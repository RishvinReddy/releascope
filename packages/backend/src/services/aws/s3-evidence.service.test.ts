import { describe, it, expect, vi } from 'vitest';
import { S3EvidenceService } from './s3-evidence.service.js';
import type { S3Client } from '@aws-sdk/client-s3';

describe('S3EvidenceService', () => {
  it('reports NOT_CONFIGURED when AWS_S3_BUCKET is unset and never claims ARCHIVED', async () => {
    const service = new S3EvidenceService({ bucket: '', region: 'us-east-1' });
    expect(service.isConfigured()).toBe(false);

    const status = await service.getStatus(true);
    expect(status.configured).toBe(false);
    expect(status.bucket).toBeNull();
    expect(status.reachable).toBeNull();

    const result = await service.archiveEvidenceBundle({
      kind: 'RELEASE_DECISION',
      owner: 'build-bros',
      repo: 'winter-relief-dispatch',
      ref: 'abc1234',
      payload: { decision: 'BLOCKED' }
    });
    expect(result.archived).toBe(false);
    expect(result.status).toBe('NOT_CONFIGURED');
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('archives evidence bundle to S3 with AES256 encryption and deterministic SHA-256', async () => {
    const sendMock = vi.fn().mockResolvedValue({ ETag: '"etag-12345"' });
    const mockClient = { send: sendMock } as unknown as S3Client;

    const service = new S3EvidenceService({
      bucket: 'releascope-evidence-prod',
      region: 'ap-south-1',
      prefix: 'winter-hacks',
      client: mockClient
    });

    const result = await service.archiveEvidenceBundle({
      kind: 'ANALYSIS',
      owner: 'build-bros',
      repo: 'winter-relief-dispatch',
      ref: 'main',
      payload: { category: 'TEST_FAILURE', confidence: 'HIGH' }
    });

    expect(result.archived).toBe(true);
    expect(result.status).toBe('ARCHIVED');
    expect(result.bucket).toBe('releascope-evidence-prod');
    expect(result.region).toBe('ap-south-1');
    expect(result.etag).toBe('etag-12345');
    expect(result.key).toMatch(/^winter-hacks\/build-bros\/winter-relief-dispatch\/main\/analysis-/);
    expect(sendMock).toHaveBeenCalledTimes(1);

    const cmd = sendMock.mock.calls[0][0];
    expect(cmd.input.ServerSideEncryption).toBe('AES256');
    expect(cmd.input.ContentType).toBe('application/json');
    expect(cmd.input.Metadata['releascope-kind']).toBe('ANALYSIS');
    expect(cmd.input.Metadata['releascope-sha256']).toBe(result.sha256);

    const status = await service.getStatus(false);
    expect(status.archivedCount).toBe(1);
    expect(status.lastArchiveAt).toBe(result.archivedAt);
  });

  it('handles S3 upload failures gracefully without leaking credentials', async () => {
    const sendMock = vi.fn().mockRejectedValue(Object.assign(new Error('AccessDenied: secret'), { name: 'AccessDenied' }));
    const mockClient = { send: sendMock } as unknown as S3Client;

    const service = new S3EvidenceService({
      bucket: 'releascope-evidence-prod',
      region: 'us-east-1',
      client: mockClient
    });

    const result = await service.archiveEvidenceBundle({
      kind: 'AI_REVIEW',
      owner: 'org',
      repo: 'app',
      ref: 'deadbeef',
      payload: { status: 'CHANGES_REQUESTED' }
    });

    expect(result.archived).toBe(false);
    expect(result.status).toBe('FAILED');
    expect(result.error).toBe('S3 upload failed (AccessDenied)');
  });

  it('verifies bucket connectivity via HeadBucketCommand', async () => {
    const sendMock = vi.fn().mockResolvedValue({});
    const mockClient = { send: sendMock } as unknown as S3Client;

    const service = new S3EvidenceService({
      bucket: 'releascope-evidence-prod',
      region: 'us-east-1',
      client: mockClient
    });

    const status = await service.getStatus(true);
    expect(status.configured).toBe(true);
    expect(status.reachable).toBe(true);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });
});
