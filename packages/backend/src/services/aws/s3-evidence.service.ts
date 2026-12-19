import { createHash } from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  type S3ClientConfig
} from '@aws-sdk/client-s3';
import type {
  AwsEvidenceVaultStatus,
  EvidenceArchiveResult,
  AwsEvidenceObjectSummary
} from '@deploypulse/shared';
import { config } from '../../config.js';

export interface EvidenceBundleInput {
  kind: 'ANALYSIS' | 'AI_REVIEW' | 'RELEASE_DECISION';
  owner: string;
  repo: string;
  ref: string;
  payload: unknown;
}

export interface S3EvidenceOptions {
  region?: string;
  bucket?: string;
  prefix?: string;
  endpoint?: string;
  client?: S3Client;
}

function sanitizeKeySegment(segment: string): string {
  return segment
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .slice(0, 120) || 'unknown';
}

export class S3EvidenceService {
  private readonly region: string;
  private readonly bucket: string | undefined;
  private readonly prefix: string;
  private readonly endpoint: string | undefined;
  private client: S3Client | null = null;
  private lastArchiveAt: string | null = null;
  private archivedCount = 0;

  constructor(options: S3EvidenceOptions = {}) {
    this.region = options.region ?? config.awsRegion;
    this.bucket = options.bucket !== undefined ? (options.bucket.trim() || undefined) : config.awsS3Bucket;
    this.prefix = (options.prefix ?? config.awsS3Prefix).replace(/^\/+|\/+$/g, '') || 'releascope-evidence';
    this.endpoint = options.endpoint !== undefined ? (options.endpoint.trim() || undefined) : config.awsS3Endpoint;
    if (options.client) {
      this.client = options.client;
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.bucket);
  }

  private getClient(): S3Client {
    if (this.client) {
      return this.client;
    }
    const clientConfig: S3ClientConfig = {
      region: this.region
    };
    if (this.endpoint) {
      clientConfig.endpoint = this.endpoint;
      clientConfig.forcePathStyle = true;
    }
    this.client = new S3Client(clientConfig);
    return this.client;
  }

  public async getStatus(verifyConnectivity = false): Promise<AwsEvidenceVaultStatus> {
    if (!this.bucket) {
      return {
        configured: false,
        provider: 'aws-s3',
        region: this.region,
        bucket: null,
        prefix: this.prefix,
        endpoint: this.endpoint ?? null,
        reachable: null,
        lastArchiveAt: this.lastArchiveAt,
        archivedCount: this.archivedCount,
        message: 'AWS S3 Evidence Vault is not configured (set AWS_S3_BUCKET and AWS credentials to enable tamper-evident cloud archival).'
      };
    }

    let reachable: boolean | null = null;
    let message = `Configured for Amazon S3 bucket "${this.bucket}" in ${this.region}.`;

    if (verifyConnectivity) {
      try {
        await this.getClient().send(new HeadBucketCommand({ Bucket: this.bucket }));
        reachable = true;
        message = `Connected to Amazon S3 bucket "${this.bucket}" (${this.region}).`;
      } catch (err: any) {
        reachable = false;
        const code = err?.name || err?.Code || 'S3_ERROR';
        message = `S3 bucket "${this.bucket}" check failed (${code}). Verify IAM permissions and credentials.`;
      }
    }

    return {
      configured: true,
      provider: 'aws-s3',
      region: this.region,
      bucket: this.bucket,
      prefix: this.prefix,
      endpoint: this.endpoint ?? null,
      reachable,
      lastArchiveAt: this.lastArchiveAt,
      archivedCount: this.archivedCount,
      message
    };
  }

  public async archiveEvidenceBundle(bundle: EvidenceBundleInput): Promise<EvidenceArchiveResult> {
    const archivedAt = new Date().toISOString();
    const canonicalJson = JSON.stringify({
      schema: 'releascope.evidence.v1',
      kind: bundle.kind,
      repository: `${bundle.owner}/${bundle.repo}`,
      ref: bundle.ref,
      archivedAt,
      payload: bundle.payload
    }, null, 2);

    const sha256 = createHash('sha256').update(canonicalJson, 'utf8').digest('hex');

    if (!this.bucket) {
      return {
        archived: false,
        status: 'NOT_CONFIGURED',
        bucket: null,
        key: null,
        region: this.region,
        etag: null,
        sha256,
        archivedAt
      };
    }

    const safeOwner = sanitizeKeySegment(bundle.owner);
    const safeRepo = sanitizeKeySegment(bundle.repo);
    const safeRef = sanitizeKeySegment(bundle.ref);
    const safeTs = archivedAt.replace(/[:.]/g, '-');
    const key = `${this.prefix}/${safeOwner}/${safeRepo}/${safeRef}/${bundle.kind.toLowerCase()}-${safeTs}-${sha256.slice(0, 8)}.json`;

    try {
      const response = await this.getClient().send(new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: canonicalJson,
        ContentType: 'application/json',
        ServerSideEncryption: 'AES256',
        Metadata: {
          'releascope-kind': bundle.kind,
          'releascope-sha256': sha256
        }
      }));

      this.archivedCount += 1;
      this.lastArchiveAt = archivedAt;

      return {
        archived: true,
        status: 'ARCHIVED',
        bucket: this.bucket,
        key,
        region: this.region,
        etag: response.ETag ? response.ETag.replace(/"/g, '') : null,
        sha256,
        archivedAt
      };
    } catch (err: any) {
      const errName = err?.name || err?.Code || 'S3UploadError';
      return {
        archived: false,
        status: 'FAILED',
        bucket: this.bucket,
        key,
        region: this.region,
        etag: null,
        sha256,
        archivedAt,
        error: `S3 upload failed (${errName})`
      };
    }
  }

  public async listRecentArchives(limit = 20): Promise<{ configured: boolean; archives: AwsEvidenceObjectSummary[] }> {
    if (!this.bucket) {
      return { configured: false, archives: [] };
    }

    const boundedLimit = Math.max(1, Math.min(limit, 100));
    const response = await this.getClient().send(new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: `${this.prefix}/`,
      MaxKeys: boundedLimit
    }));

    const archives: AwsEvidenceObjectSummary[] = (response.Contents || [])
      .filter((item) => Boolean(item.Key))
      .map((item) => ({
        key: item.Key as string,
        size: item.Size ?? 0,
        lastModified: item.LastModified ? item.LastModified.toISOString() : null,
        etag: item.ETag ? item.ETag.replace(/"/g, '') : null
      }))
      .sort((a, b) => (b.lastModified || '').localeCompare(a.lastModified || ''));

    return { configured: true, archives };
  }
}

export const s3EvidenceService = new S3EvidenceService();
