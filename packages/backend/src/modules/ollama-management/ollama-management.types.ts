export type ModelCategory =
  | 'general'
  | 'coding'
  | 'reasoning'
  | 'math'
  | 'vision'
  | 'embedding'
  | 'lightweight'
  | 'instruction'
  | 'research'
  | 'security'
  | 'small'
  | 'large';

export type ModelCapability = 'completion' | 'coding' | 'reasoning' | 'vision' | 'tools' | 'embedding';

export type HardwareSuitabilityLevel = 'suitable' | 'constrained' | 'not_recommended' | 'unknown';

export interface HardwareSuitability {
  level: HardwareSuitabilityLevel;
  reason: string;
  estimatedMemoryBytes: number | null;
  isEstimate: true;
}

export interface HardwareProfile {
  detectedAt: string;
  os: string;
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalRamBytes: number;
  freeRamBytes: number;
  appleSiliconUnifiedMemory: boolean;
  gpuName: string | null;
  vramBytes: number | null;
  diskFreeBytes: number | null;
  diskTotalBytes: number | null;
  detectionSource: 'detected' | 'manual_override';
  notes: string[];
}

export interface ModelCatalogVariant {
  tag: string;
  parameterSize: string;
  quantization?: string;
  estimatedDownloadBytes?: number;
  contextLength?: number;
}

export interface ModelCatalogEntry {
  id: string;
  name: string;
  family: string;
  publisher: string;
  description: string;
  categories: ModelCategory[];
  capabilities: ModelCapability[];
  variants: ModelCatalogVariant[];
  defaultTag: string;
  parameterSize?: string;
  quantization?: string;
  contextLength?: number;
  estimatedDownloadBytes?: number;
  license?: string;
  sourceUrl: string;
  catalogSource: 'ollama_library' | 'curated_registry';
  availability: 'available' | 'unknown' | 'unavailable';
  installed: boolean;
  installedTags: string[];
  suitability?: HardwareSuitability;
}

export interface InstalledModelRecord {
  name: string;
  model: string;
  family?: string;
  parameterSize?: string;
  quantizationLevel?: string;
  sizeBytes: number;
  digest: string;
  modifiedAt: string;
  capabilities: string[];
  contextLength?: number;
  isRunning: boolean;
  isDefault: boolean;
  suitability: HardwareSuitability;
}

export interface RunningModelRecord {
  name: string;
  model: string;
  sizeBytes: number;
  sizeVramBytes: number;
  processorSummary: string;
  expiresAt: string;
  contextLength?: number;
}

export type DownloadJobStatus = 'QUEUED' | 'DOWNLOADING' | 'VERIFYING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface ModelDownloadJob {
  id: string;
  modelName: string;
  status: DownloadJobStatus;
  phase: string;
  totalBytes: number | null;
  completedBytes: number | null;
  percent: number | null;
  indeterminate: boolean;
  error?: string;
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
}

export type ReleascopeAiCapabilityKey =
  | 'aiCommandCenter'
  | 'incidentIntelligence'
  | 'changeRisk'
  | 'releaseReadiness'
  | 'releaseNotes'
  | 'repositoryQa'
  | 'visionAnalysis'
  | 'embedding';

export type ModelAssignmentMap = Record<ReleascopeAiCapabilityKey, string>;

export interface LocalAiRuntimeOverview {
  connected: boolean;
  state:
    | 'CONNECTED'
    | 'DISCONNECTED'
    | 'NO_MODELS_INSTALLED'
    | 'DOWNLOADING'
    | 'ERROR';
  endpoint: string;
  isLoopback: boolean;
  version: string | null;
  installedCount: number;
  runningCount: number;
  activeDownloadsCount: number;
  defaultModel: string;
  lastSuccessfulConnectionAt: string | null;
  lastError: string | null;
  deploymentNote: string;
}

export interface PlaygroundTestResult {
  model: string;
  prompt: string;
  response: string;
  latencyMs: number;
  promptEvalCount: number | null;
  evalCount: number | null;
  tokensPerSecond: number | null;
  validJson: boolean | null;
  error?: string;
}
