import type {
  HealthResponse,
  RepoDetailsResponse,
  PaginatedRunsResponse,
  JobsResponse,
  ApiErrorResponse,
  WorkflowAnalyzeResponse,
  PaginatedAnalysesResponse,
  AnalysisDetailResponse,
  AnalysesFilterQuery,
  AiStatusResponse,
  AiAnalysesResponse,
  AiCommitAnalysis,
  AiFinding,
  AiAnalysisJob,
  AwsEvidenceVaultStatus,
  GitHubRepositoryItem
} from '@deploypulse/shared';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export class FrontendApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'FrontendApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Accept': 'application/json',
      ...options?.headers
    }
  });

  if (!response.ok) {
    let errorCode = 'API_ERROR';
    let errorMessage = `Request failed with status ${response.status}`;
    let details: unknown;

    try {
      const errorJson = (await response.json()) as ApiErrorResponse;
      if (errorJson && errorJson.error) {
        errorCode = errorJson.error.code || errorCode;
        errorMessage = errorJson.error.message || errorMessage;
        details = errorJson.error.details;
      }
    } catch {
      // Non-JSON error body fallback
    }

    throw new FrontendApiError(errorMessage, response.status, errorCode, details);
  }

  return response.json() as Promise<T>;
}

export async function fetchHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health');
}

export async function fetchRepository(owner: string, repo: string): Promise<RepoDetailsResponse> {
  return request<RepoDetailsResponse>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
}

export async function fetchWorkflowRuns(
  owner: string,
  repo: string,
  options?: {
    page?: number;
    perPage?: number;
    conclusion?: string;
    branch?: string;
  }
): Promise<PaginatedRunsResponse> {
  const queryParams = new URLSearchParams();
  if (options?.page) queryParams.set('page', String(options.page));
  if (options?.perPage) queryParams.set('perPage', String(options.perPage));
  if (options?.conclusion) queryParams.set('conclusion', options.conclusion);
  if (options?.branch) queryParams.set('branch', options.branch);

  const queryString = queryParams.toString();
  const endpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/runs${queryString ? `?${queryString}` : ''}`;
  return request<PaginatedRunsResponse>(endpoint);
}

export async function fetchWorkflowJobs(
  owner: string,
  repo: string,
  runId: number
): Promise<JobsResponse> {
  return request<JobsResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/runs/${runId}/jobs`
  );
}

// ==============================================================================
// Phase 11 — Real GitHub & Continuous Monitoring API Calls
// ==============================================================================

import type {
  GitHubConnectionResponse,
  GitHubAccountResponse,
  GitHubRepositoriesResponse,
  MonitoringStatusResponse,
  MonitoringRepositoriesResponse,
  MonitoringEventsResponse,
  ToggleMonitoringResponse,
  SyncMonitoringResponse,
  MonitoredBranchesResponse,
  ToggleBranchResponse,
  UpdateBranchPolicyResponse,
  AiAnalysisPolicy
} from '@deploypulse/shared';

export async function fetchGitHubConnection(): Promise<GitHubConnectionResponse> {
  return request<GitHubConnectionResponse>('/github/connection');
}

export async function fetchGitHubAccount(): Promise<GitHubAccountResponse> {
  return request<GitHubAccountResponse>('/github/account');
}

export async function fetchGitHubRepositories(options?: {
  all?: boolean;
  page?: number;
  perPage?: number;
}): Promise<GitHubRepositoriesResponse> {
  const query = new URLSearchParams();
  if (options?.all) query.set('all', 'true');
  if (options?.page) query.set('page', String(options.page));
  if (options?.perPage) query.set('perPage', String(options.perPage));
  const qs = query.toString();
  return request<GitHubRepositoriesResponse>(`/github/repositories${qs ? `?${qs}` : ''}`);
}

export async function fetchMonitoringStatus(): Promise<MonitoringStatusResponse> {
  return request<MonitoringStatusResponse>('/monitoring/status');
}

export async function fetchMonitoredRepositories(): Promise<MonitoringRepositoriesResponse> {
  return request<MonitoringRepositoriesResponse>('/monitoring/repositories');
}

export async function fetchMonitoringEvents(options?: {
  page?: number;
  perPage?: number;
  repoId?: number;
  branch?: string;
}): Promise<MonitoringEventsResponse> {
  const query = new URLSearchParams();
  if (options?.page) query.set('page', String(options.page));
  if (options?.perPage) query.set('perPage', String(options.perPage));
  if (options?.repoId) query.set('repoId', String(options.repoId));
  if (options?.branch && options.branch.trim()) query.set('branch', options.branch.trim());
  const qs = query.toString();
  return request<MonitoringEventsResponse>(`/monitoring/events${qs ? `?${qs}` : ''}`);
}

export async function fetchRepositoryBranches(repoId: string | number): Promise<MonitoredBranchesResponse> {
  return request<MonitoredBranchesResponse>(`/monitoring/repositories/${encodeURIComponent(String(repoId))}/branches`);
}

export async function toggleBranchMonitoring(
  repoId: string | number,
  branchName: string,
  isMonitored?: boolean
): Promise<ToggleBranchResponse> {
  return request<ToggleBranchResponse>(
    `/monitoring/repositories/${encodeURIComponent(String(repoId))}/branches/${encodeURIComponent(branchName)}/toggle`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ isMonitored })
    }
  );
}

export async function setBranchAiPolicy(
  repoId: string | number,
  branchName: string,
  policy: AiAnalysisPolicy
): Promise<UpdateBranchPolicyResponse> {
  return request<UpdateBranchPolicyResponse>(
    `/monitoring/repositories/${encodeURIComponent(String(repoId))}/branches/${encodeURIComponent(branchName)}/policy`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ policy })
    }
  );
}

export async function toggleRepositoryMonitoring(id: string, enabled?: boolean): Promise<ToggleMonitoringResponse> {
  return request<ToggleMonitoringResponse>(`/monitoring/repositories/${encodeURIComponent(id)}/toggle`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ enabled })
  });
}

export async function triggerMonitoringSync(): Promise<SyncMonitoringResponse> {
  return request<SyncMonitoringResponse>('/monitoring/sync', {
    method: 'POST'
  });
}

// ==============================================================================
// Failure Diagnosis & Analysis API Calls
// ==============================================================================

export async function analyzeWorkflowRun(
  owner: string,
  repo: string,
  runId: number,
  options?: { forceReanalysis?: boolean; jobId?: number }
): Promise<WorkflowAnalyzeResponse> {
  return request<WorkflowAnalyzeResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/runs/${runId}/analyze`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(options || {})
    }
  );
}

export async function fetchAnalyses(filter?: AnalysesFilterQuery): Promise<PaginatedAnalysesResponse> {
  const query = new URLSearchParams();
  if (filter?.page) query.set('page', String(filter.page));
  if (filter?.perPage) query.set('perPage', String(filter.perPage));
  if (filter?.failureCategory) query.set('failureCategory', filter.failureCategory);
  if (filter?.severity) query.set('severity', filter.severity);
  if (filter?.sort) query.set('sort', filter.sort);
  if (filter?.repoOwner) query.set('repoOwner', filter.repoOwner);
  if (filter?.repoName) query.set('repoName', filter.repoName);
  const qs = query.toString();
  return request<PaginatedAnalysesResponse>(`/analyses${qs ? `?${qs}` : ''}`);
}

export async function fetchAnalysisById(id: string): Promise<AnalysisDetailResponse> {
  return request<AnalysisDetailResponse>(`/analyses/${encodeURIComponent(id)}`);
}

// ==============================================================================
// AI Commit Intelligence Engine API Calls
// ==============================================================================

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  return request<AiStatusResponse>('/ai/status');
}

export async function fetchAiAnalyses(options?: {
  repoOwner?: string;
  repoName?: string;
  page?: number;
  perPage?: number;
}): Promise<AiAnalysesResponse> {
  const query = new URLSearchParams();
  if (options?.repoOwner) query.set('repoOwner', options.repoOwner);
  if (options?.repoName) query.set('repoName', options.repoName);
  if (options?.page) query.set('page', String(options.page));
  if (options?.perPage) query.set('perPage', String(options.perPage));
  const qs = query.toString();
  return request<AiAnalysesResponse>(`/ai/analyses${qs ? `?${qs}` : ''}`);
}

export async function fetchAiAnalysisById(id: string): Promise<AiCommitAnalysis> {
  return request<AiCommitAnalysis>(`/ai/analyses/${encodeURIComponent(id)}`);
}

export async function fetchAiAnalysisByCommit(
  owner: string,
  repo: string,
  sha: string
): Promise<AiCommitAnalysis> {
  return request<AiCommitAnalysis>(
    `/ai/commits/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(sha)}`
  );
}

export async function triggerCommitAnalysis(
  owner: string,
  repo: string,
  sha: string,
  options?: { sync?: boolean; repoId?: number; branch?: string; forceRefresh?: boolean }
): Promise<{ status: string; job?: AiAnalysisJob; analysis?: AiCommitAnalysis }> {
  const query = new URLSearchParams();
  if (options?.sync) query.set('sync', 'true');
  if (options?.forceRefresh) query.set('forceRefresh', 'true');
  const qs = query.toString();

  return request<{ status: string; job?: AiAnalysisJob; analysis?: AiCommitAnalysis }>(
    `/ai/commits/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(sha)}/analyze${qs ? `?${qs}` : ''}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        repoId: options?.repoId,
        branch: options?.branch
      })
    }
  );
}

export async function fetchAiFindings(options?: {
  analysisId?: string;
  severity?: string;
  category?: string;
  limit?: number;
}): Promise<{ findings: AiFinding[]; total: number }> {
  const query = new URLSearchParams();
  if (options?.analysisId) query.set('analysisId', options.analysisId);
  if (options?.severity) query.set('severity', options.severity);
  if (options?.category) query.set('category', options.category);
  if (options?.limit) query.set('limit', String(options.limit));
  const qs = query.toString();
  return request<{ findings: AiFinding[]; total: number }>(`/ai/findings${qs ? `?${qs}` : ''}`);
}

export async function fetchAiQueue(): Promise<{
  isProcessing: boolean;
  pendingCount: number;
  currentJob: any;
}> {
  return request<{ isProcessing: boolean; pendingCount: number; currentJob: any }>('/ai/queue');
}

export async function retryAiJob(jobId: string): Promise<{ success: boolean; message: string }> {
  return request<{ success: boolean; message: string }>(`/ai/analyses/${encodeURIComponent(jobId)}/retry`, {
    method: 'POST'
  });
}

export async function fetchAwsStatus(verify = false): Promise<AwsEvidenceVaultStatus> {
  return request<AwsEvidenceVaultStatus>(`/aws/status${verify ? '?verify=true' : ''}`);
}

export async function seedWinterReliefDemo(): Promise<{
  simulated: boolean;
  analysis: { id: string; repoOwner: string; repoName: string; failureCategory: string };
}> {
  return request('/demo/winter-relief', {
    method: 'POST'
  });
}

export interface SettingsOverviewResponse {
  checkedAt: string;
  runtime: { version: string; nodeVersion: string; environment: string; uptimeSeconds: number };
  database: { healthy: boolean; type: string; journalMode: string };
  github: { tokenConfigured: boolean; configuredUsername: string | null };
  monitoring: { running: boolean; pollIntervalSeconds: number; lastSyncAt: string | null; etagEnabled: boolean; monitoredReposCount: number };
  ai: { enabled: boolean; runtimeAvailable: boolean; modelAvailable: boolean; modelName: string; baseUrl: string; queue: { pendingJobs: number; runningJobs: number; completedJobs: number; failedJobs: number } };
  diagnostics: { registeredRulesCount: number };
  storage: { awsConfigured: boolean; awsRegion: string; awsBucketConfigured: boolean; awsPrefix: string; awsArchivedCount: number; awsLastArchiveAt: string | null };
}

export interface MonitoringSettingsResponse {
  running: boolean;
  pollIntervalSeconds: number;
  minPollIntervalSeconds: number;
  maxPollIntervalSeconds: number;
  etagConditionalRequests: boolean;
  lastSyncAt: string | null;
  monitoredReposCount: number;
  totalReposCount: number;
  tokenConfigured: boolean;
}

export interface DiagnosticRuleMetadata {
  id: string;
  category: string;
  name: string;
  description: string;
  specificity: number;
  matchStrength: string;
  patternsCount: number;
  active: boolean;
  recommendations: string[];
}

export interface DiagnosticRulesRegistryResponse {
  totalRules: number;
  activeRules: number;
  mutable: boolean;
  byCategory: Record<string, number>;
  rules: DiagnosticRuleMetadata[];
}

export interface SecuritySettingsResponse {
  controls: Array<{ id: string; name: string; status: 'IMPLEMENTED' | 'NOT_IMPLEMENTED'; detail: string }>;
  credentialsExposedToClient: boolean;
}

export interface NotificationSettingsResponse {
  implemented: boolean;
  channels: Array<{ id: string; label: string; status: string }>;
  message: string;
}

export interface DataManagementResponse {
  databaseHealthy: boolean;
  storageType: string;
  counts: {
    analyses: number;
    monitoredRepositories: number;
    monitoredBranches: number;
    aiCommitAnalyses: number;
    codeWorkspaces: number;
  };
  exportSupported: boolean;
  bulkClearSupported: boolean;
}

export interface DiagnosticsSummaryResponse {
  generatedAt: string;
  application: string;
  version: string;
  nodeVersion: string;
  environment: string;
  checks: Record<string, unknown>;
  registeredRulesCount: number;
}

export async function fetchSettingsOverview(): Promise<SettingsOverviewResponse> {
  return request<SettingsOverviewResponse>('/settings/overview');
}

export async function fetchMonitoringSettings(): Promise<MonitoringSettingsResponse> {
  return request<MonitoringSettingsResponse>('/settings/monitoring');
}

export async function updateMonitoringSettings(pollIntervalSeconds: number): Promise<{ success: boolean; pollIntervalSeconds: number; updatedAt: string }> {
  return request('/settings/monitoring', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pollIntervalSeconds })
  });
}

export async function fetchDiagnosticRulesRegistry(): Promise<DiagnosticRulesRegistryResponse> {
  return request<DiagnosticRulesRegistryResponse>('/settings/diagnostics/rules');
}

export async function fetchSecuritySettings(): Promise<SecuritySettingsResponse> {
  return request<SecuritySettingsResponse>('/settings/security');
}

export async function fetchNotificationSettings(): Promise<NotificationSettingsResponse> {
  return request<NotificationSettingsResponse>('/settings/notifications');
}

export async function fetchDataManagementSettings(): Promise<DataManagementResponse> {
  return request<DataManagementResponse>('/settings/data');
}

export async function fetchDiagnosticsSummary(): Promise<DiagnosticsSummaryResponse> {
  return request<DiagnosticsSummaryResponse>('/settings/diagnostics');
}

export interface OllamaCheckResponse {
  binaryInstalled: boolean;
  daemonRunning: boolean;
  availableModels: string[];
  activeModel: string;
  managedByReleascope: boolean;
  message: string;
}

export interface OllamaStartResponse {
  running: boolean;
  model: string;
  availableModels: string[];
  message: string;
}

export interface OllamaStopResponse {
  running: boolean;
  message: string;
}

export async function checkOllamaRuntime(): Promise<OllamaCheckResponse> {
  return request<OllamaCheckResponse>('/ai/ollama/check');
}

export async function startOllamaModel(model: string): Promise<OllamaStartResponse> {
  return request<OllamaStartResponse>('/ai/ollama/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model })
  });
}

export async function stopOllamaRuntime(): Promise<OllamaStopResponse> {
  return request<OllamaStopResponse>('/ai/ollama/stop', {
    method: 'POST'
  });
}

export interface AiOrchestrationEnvelope<T> {
  capability: string;
  aiGenerated: true;
  advisoryOnly: true;
  model: string;
  generatedAt: string;
  latencyMs: number;
  status:
    | 'COMPLETED'
    | 'OLLAMA_UNAVAILABLE'
    | 'MODEL_NOT_INSTALLED'
    | 'INFERENCE_TIMEOUT'
    | 'INVALID_OUTPUT'
    | 'MISSING_EVIDENCE';
  data: T | null;
  error?: string;
  ungroundedReferencesRemoved?: number;
}

export interface AiRuntimeMetricsResponse {
  daemonAvailable: boolean;
  modelName: string;
  modelAvailable: boolean;
  availableModels: string[];
  lastSuccessfulInferenceAt: string | null;
  lastFailureAt: string | null;
  lastFailureMessage: string | null;
  lastLatencyMs: number | null;
  timeoutCount: number;
  totalRequests: number;
  queue: {
    pendingJobs: number;
    runningJobs: number;
    completedJobs: number;
    failedJobs: number;
  };
}

export interface IncidentIntelligenceData {
  incidentSummary: string;
  probableRootCause: string;
  affectedComponent: string;
  failureClassification: string;
  evidenceReferences: string[];
  investigationSteps: string[];
  suggestedRemediation: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  uncertaintyNote: string;
}

export interface ChangeRiskData {
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  riskRationale: string;
  affectedFiles: string[];
  securitySensitivities: string[];
  evidenceReferences: string[];
  recommendedTests: string[];
  reviewChecklist: string[];
}

export interface ReleaseReadinessData {
  releaseSummary: string;
  verifiedEvidence: string[];
  blockingConditions: string[];
  nonBlockingWarnings: string[];
  missingValidation: string[];
  recommendedNextSteps: string[];
}

export interface ReleaseNotesData {
  title: string;
  audience: 'technical' | 'user-facing';
  markdown: string;
  breakingChanges: string[];
  bugFixes: string[];
  securityChanges: string[];
  sourceReferences: string[];
}

export interface RepositoryQaData {
  answer: string;
  evidenceReferences: string[];
  uncertainty: string;
  followUpSuggestions: string[];
}

export async function fetchAiRuntimeMetrics(): Promise<AiRuntimeMetricsResponse> {
  return request<AiRuntimeMetricsResponse>('/ai/intelligence/runtime');
}

export async function runIncidentIntelligence(payload: {
  owner?: string;
  repo?: string;
  runId?: number;
  workflowName?: string;
  jobName?: string;
  logExcerpt?: string;
  analysisId?: string;
}): Promise<AiOrchestrationEnvelope<IncidentIntelligenceData>> {
  return request('/ai/intelligence/incident', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function runChangeRiskAssessment(payload: {
  owner?: string;
  repo?: string;
  commitSha?: string;
  branch?: string;
  commitMessage?: string;
}): Promise<AiOrchestrationEnvelope<ChangeRiskData>> {
  return request('/ai/intelligence/change-risk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function runReleaseReadinessAdvisor(payload: {
  owner?: string;
  repo?: string;
  ciStatus?: string;
  policyDecision?: string;
  analysisId?: string;
}): Promise<AiOrchestrationEnvelope<ReleaseReadinessData>> {
  return request('/ai/intelligence/release-readiness', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function generateAiReleaseNotes(payload: {
  owner?: string;
  repo?: string;
  audience?: 'technical' | 'user-facing';
}): Promise<AiOrchestrationEnvelope<ReleaseNotesData>> {
  return request('/ai/intelligence/release-notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function askRepositoryIntelligence(payload: {
  question: string;
  owner?: string;
  repo?: string;
}): Promise<AiOrchestrationEnvelope<RepositoryQaData>> {
  return request('/ai/intelligence/repository-qa', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export type ChatContextType =
  | 'general'
  | 'repository'
  | 'branch'
  | 'workflow_run'
  | 'commit'
  | 'analysis';

export interface AiChatConversation {
  id: string;
  title: string;
  contextType: ChatContextType;
  contextId: string | null;
  contextLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiChatAttachmentPayload {
  name: string;
  mimeType: string;
  kind: 'image' | 'text' | 'binary';
  sizeBytes: number;
  content: string;
}

export interface AiChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  model: string | null;
  status: string;
  metadata: {
    advisoryOnly: true;
    aiGenerated?: boolean;
    groundingMode: 'general' | 'repository_evidence';
    evidenceReferences: string[];
    suggestedActions: Array<{ label: string; route: string }>;
    latencyMs?: number;
    uncertainty?: string;
    error?: string;
    attachments?: Array<{
      name: string;
      mimeType: string;
      kind: 'image' | 'text' | 'binary';
      sizeBytes: number;
    }>;
    coverage?: {
      scopeMode: string;
      discoveredRepos: number;
      analyzedRepos: number;
      skippedRepos: number;
      unavailableRepos: Array<{ fullName: string; reason: string }>;
      lastRefreshedAt: string;
      source: string;
    };
  } | null;
  createdAt: string;
}

export interface AiChatContextOptions {
  repositories: Array<{ fullName: string; defaultBranch: string }>;
  analyses: Array<{ id: string; label: string; category: string; severity: string }>;
  commits: Array<{ sha: string; repoFullName: string; title: string; status: string }>;
}

export async function fetchAiChatRuntime(): Promise<AiRuntimeMetricsResponse> {
  return request<AiRuntimeMetricsResponse>('/ai/chat/runtime');
}

export async function fetchAiChatContextOptions(): Promise<AiChatContextOptions> {
  return request<AiChatContextOptions>('/ai/chat/context-options');
}

export async function fetchAiChatConversations(): Promise<{ conversations: AiChatConversation[] }> {
  return request('/ai/chat/conversations');
}

export async function createAiChatConversation(payload: {
  title?: string;
  contextType?: ChatContextType;
  contextId?: string | null;
}): Promise<{ conversation: AiChatConversation }> {
  return request('/ai/chat/conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function fetchAiChatConversation(
  id: string
): Promise<{ conversation: AiChatConversation; messages: AiChatMessage[] }> {
  return request(`/ai/chat/conversations/${encodeURIComponent(id)}`);
}

export async function deleteAiChatConversation(id: string): Promise<{ success: boolean }> {
  return request(`/ai/chat/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}

export type WorkspaceScopeMode =
  | 'single_repo'
  | 'multi_repo'
  | 'entire_github'
  | 'workflow_investigation'
  | 'pr_change_review';

export interface WorkspacePreferences {
  contextDepth: 'metadata' | 'workflows' | 'commits_prs' | 'expanded';
  timeRange: '24h' | '7d' | '30d' | '90d';
  analysisFocus: 'reliability' | 'security' | 'code_quality' | 'ci_cd' | 'release_readiness' | 'general';
  evidenceMode: 'concise' | 'detailed' | 'report';
  selectedModel?: string;
}

export interface AiWorkspace {
  id: string;
  name: string;
  scopeMode: WorkspaceScopeMode;
  selectedRepos: string[];
  pinnedRepos: string[];
  branchByRepo: Record<string, string>;
  preferences: WorkspacePreferences;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string;
}

export interface GitHubCapabilityStatus {
  id: string;
  label: string;
  requiredPermission: string;
  status: 'AVAILABLE' | 'INSUFFICIENT_PERMISSION' | 'NOT_CONFIGURED' | 'NOT_SUPPORTED' | 'TEMPORARILY_UNAVAILABLE';
  detail: string;
}

export interface GitHubWorkspaceInventory {
  connected: boolean;
  authenticatedUser: string | null;
  tokenType: string;
  source: 'github_live' | 'local_cache' | 'unconfigured';
  page: number;
  perPage: number;
  totalCount: number;
  hasNextPage: boolean;
  repositories: GitHubRepositoryItem[];
  capabilities: GitHubCapabilityStatus[];
  rateLimit: { remaining: number; limit: number; reset: number } | null;
  error?: string;
}

export async function fetchGitHubWorkspaceInventory(params?: {
  page?: number;
  perPage?: number;
  all?: boolean;
  search?: string;
  visibility?: 'all' | 'public' | 'private' | 'internal';
  owner?: string;
  archived?: 'all' | 'active' | 'archived';
}): Promise<GitHubWorkspaceInventory> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.perPage) qs.set('perPage', String(params.perPage));
  if (params?.all) qs.set('all', 'true');
  if (params?.search) qs.set('search', params.search);
  if (params?.visibility && params.visibility !== 'all') qs.set('visibility', params.visibility);
  if (params?.owner) qs.set('owner', params.owner);
  if (params?.archived && params.archived !== 'all') qs.set('archived', params.archived);
  const query = qs.toString();
  return request<GitHubWorkspaceInventory>(`/ai/chat/github/inventory${query ? `?${query}` : ''}`);
}

export async function fetchAiWorkspaces(): Promise<{ workspaces: AiWorkspace[] }> {
  return request('/ai/chat/workspaces');
}

export async function createAiWorkspace(payload: {
  name: string;
  scopeMode: WorkspaceScopeMode;
  selectedRepos: string[];
  pinnedRepos?: string[];
  branchByRepo?: Record<string, string>;
  preferences?: Partial<WorkspacePreferences>;
}): Promise<{ workspace: AiWorkspace }> {
  return request('/ai/chat/workspaces', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function deleteAiWorkspace(id: string): Promise<{ success: boolean }> {
  return request(`/ai/chat/workspaces/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}

export async function sendAiChatMessage(
  conversationId: string,
  payload: {
    message: string;
    contextType?: ChatContextType;
    contextId?: string | null;
    scopeMode?: WorkspaceScopeMode;
    selectedRepos?: string[];
    branchByRepo?: Record<string, string>;
    preferences?: Partial<WorkspacePreferences>;
    attachments?: AiChatAttachmentPayload[];
  }
): Promise<{
  conversation: AiChatConversation;
  userMessage: AiChatMessage;
  assistantMessage: AiChatMessage;
}> {
  return request(`/ai/chat/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export interface GitHubTokenSummary {
  id: string;
  label: string;
  tokenType: 'fine-grained' | 'classic' | 'oauth' | 'unknown';
  maskedPreview: string;
  githubLogin: string | null;
  scopes: string[];
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  rateLimitReset: number | null;
  isActive: boolean;
  isMultiEnabled: boolean;
  status: 'VALID' | 'INVALID' | 'RATE_LIMITED' | 'UNVERIFIED';
  lastError: string | null;
  lastUsedAt: string | null;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GitHubTokensResponse {
  tokens: GitHubTokenSummary[];
  envTokenConfigured: boolean;
  activeTokenId: string | null;
  multiPoolCount: number;
}

export async function fetchGitHubTokens(): Promise<GitHubTokensResponse> {
  return request<GitHubTokensResponse>('/settings/github-tokens');
}

export async function saveGitHubToken(payload: {
  token: string;
  label?: string;
  activate?: boolean;
  multiEnabled?: boolean;
}): Promise<{ token: GitHubTokenSummary }> {
  return request('/settings/github-tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function activateGitHubToken(id: string): Promise<{ token: GitHubTokenSummary }> {
  return request(`/settings/github-tokens/${encodeURIComponent(id)}/activate`, {
    method: 'POST'
  });
}

export async function updateGitHubToken(
  id: string,
  payload: { label?: string; isMultiEnabled?: boolean }
): Promise<{ token: GitHubTokenSummary }> {
  return request(`/settings/github-tokens/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function verifyGitHubTokenById(id: string): Promise<{ token: GitHubTokenSummary }> {
  return request(`/settings/github-tokens/${encodeURIComponent(id)}/verify`, {
    method: 'POST'
  });
}

export async function deleteGitHubToken(id: string): Promise<{ success: boolean }> {
  return request(`/settings/github-tokens/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}

// ============================================================================
// Local AI Model Hub API
// ============================================================================

export type ModelSuitabilityLevel = 'suitable' | 'constrained' | 'not_recommended' | 'unknown';

export interface LocalAiHardwareProfile {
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

export interface LocalAiRuntimeOverview {
  connected: boolean;
  state: 'CONNECTED' | 'DISCONNECTED' | 'NO_MODELS_INSTALLED' | 'DOWNLOADING' | 'ERROR';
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

export interface LocalAiCatalogEntry {
  id: string;
  name: string;
  family: string;
  publisher: string;
  description: string;
  categories: string[];
  capabilities: string[];
  variants: Array<{
    tag: string;
    parameterSize: string;
    quantization?: string;
    estimatedDownloadBytes?: number;
    contextLength?: number;
  }>;
  defaultTag: string;
  parameterSize?: string;
  contextLength?: number;
  estimatedDownloadBytes?: number;
  license?: string;
  sourceUrl: string;
  catalogSource: 'ollama_library' | 'curated_registry';
  availability: 'available' | 'unknown' | 'unavailable';
  installed: boolean;
  installedTags: string[];
  suitability?: {
    level: ModelSuitabilityLevel;
    reason: string;
    estimatedMemoryBytes: number | null;
    isEstimate: true;
  };
}

export interface LocalAiInstalledModel {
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
  suitability: {
    level: ModelSuitabilityLevel;
    reason: string;
    estimatedMemoryBytes: number | null;
    isEstimate: true;
  };
}

export interface LocalAiRunningModel {
  name: string;
  model: string;
  sizeBytes: number;
  sizeVramBytes: number;
  processorSummary: string;
  expiresAt: string;
  contextLength?: number;
}

export interface LocalAiDownloadJob {
  id: string;
  modelName: string;
  status: 'QUEUED' | 'DOWNLOADING' | 'VERIFYING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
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

export interface LocalAiPlaygroundResult {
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

export type ReleascopeCapabilityKey =
  | 'aiCommandCenter'
  | 'incidentIntelligence'
  | 'changeRisk'
  | 'releaseReadiness'
  | 'releaseNotes'
  | 'repositoryQa'
  | 'visionAnalysis'
  | 'embedding';

export type LocalAiAssignments = Record<ReleascopeCapabilityKey, string>;

export async function fetchLocalAiRuntime(): Promise<LocalAiRuntimeOverview> {
  return request('/local-ai/runtime');
}

export async function fetchLocalAiHardware(): Promise<LocalAiHardwareProfile> {
  return request('/local-ai/hardware');
}

export async function updateLocalAiHardwareOverride(payload: {
  reset?: boolean;
  totalRamGb?: number;
  vramGb?: number;
  diskFreeGb?: number;
  gpuName?: string;
}): Promise<LocalAiHardwareProfile> {
  return request('/local-ai/hardware', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function fetchLocalAiCatalog(params?: {
  search?: string;
  category?: string;
  capability?: string;
  installedFilter?: 'all' | 'installed' | 'not_installed';
  suitabilityFilter?: 'all' | 'suitable' | 'constrained';
  sortBy?: 'name' | 'size' | 'suitability';
  refresh?: boolean;
}): Promise<{
  models: LocalAiCatalogEntry[];
  totalCount: number;
  liveRegistrySynced: boolean;
  lastRefreshedAt?: string | null;
}> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.capability && params.capability !== 'all') qs.set('capability', params.capability);
  if (params?.installedFilter && params.installedFilter !== 'all') qs.set('installedFilter', params.installedFilter);
  if (params?.suitabilityFilter && params.suitabilityFilter !== 'all') qs.set('suitabilityFilter', params.suitabilityFilter);
  if (params?.sortBy) qs.set('sortBy', params.sortBy);
  if (params?.refresh) qs.set('refresh', 'true');
  const query = qs.toString();
  return request(`/local-ai/catalog${query ? `?${query}` : ''}`);
}

export interface LocalAiResolveIdentifierResponse {
  identifier: string;
  baseName: string;
  tag: string;
  alreadyInstalled: boolean;
  catalogMatch: LocalAiCatalogEntry | null;
  libraryReachable: boolean | null;
  suitability: {
    level: ModelSuitabilityLevel;
    reason: string;
    estimatedMemoryBytes: number | null;
    isEstimate: true;
  };
  sourceUrl: string;
}

export async function resolveLocalAiModelIdentifier(model: string): Promise<LocalAiResolveIdentifierResponse> {
  return request('/local-ai/models/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model })
  });
}

export async function fetchLocalAiInstalledModels(): Promise<{ models: LocalAiInstalledModel[] }> {
  return request('/local-ai/models');
}

export async function fetchLocalAiRunningModels(): Promise<{ models: LocalAiRunningModel[] }> {
  return request('/local-ai/models/running');
}

export async function pullLocalAiModel(model: string): Promise<{ job: LocalAiDownloadJob }> {
  return request('/local-ai/models/pull', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model })
  });
}

export async function fetchLocalAiDownloads(): Promise<{ downloads: LocalAiDownloadJob[] }> {
  return request('/local-ai/downloads');
}

export async function cancelLocalAiDownload(id: string): Promise<{ job: LocalAiDownloadJob }> {
  return request(`/local-ai/downloads/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
}

export async function retryLocalAiDownload(id: string): Promise<{ job: LocalAiDownloadJob }> {
  return request(`/local-ai/downloads/${encodeURIComponent(id)}/retry`, { method: 'POST' });
}

export async function activateLocalAiModel(name: string): Promise<{
  activated: boolean;
  model: string;
  assignments: LocalAiAssignments;
}> {
  return request(`/local-ai/models/${encodeURIComponent(name)}/activate`, { method: 'POST' });
}

export async function unloadLocalAiModel(name: string): Promise<{ unloaded: boolean; model: string }> {
  return request(`/local-ai/models/${encodeURIComponent(name)}/unload`, { method: 'POST' });
}

export async function deleteLocalAiModel(name: string): Promise<{ deleted: boolean; model: string }> {
  return request(`/local-ai/models/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirm: true })
  });
}

export async function testLocalAiModel(
  name: string,
  payload: { prompt: string; formatJson?: boolean; temperature?: number }
): Promise<LocalAiPlaygroundResult> {
  return request(`/local-ai/models/${encodeURIComponent(name)}/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function compareLocalAiModels(payload: {
  models: string[];
  prompt: string;
  formatJson?: boolean;
}): Promise<{ prompt: string; methodologyNote: string; results: LocalAiPlaygroundResult[] }> {
  return request('/local-ai/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function fetchLocalAiAssignments(): Promise<{ assignments: LocalAiAssignments }> {
  return request('/local-ai/assignments');
}

export async function assignLocalAiCapabilityModel(
  capability: ReleascopeCapabilityKey,
  model: string
): Promise<{ assignments: LocalAiAssignments }> {
  return request('/local-ai/assignments', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ capability, model })
  });
}

export async function clearLocalAiCapabilityModel(
  capability: ReleascopeCapabilityKey
): Promise<{ assignments: LocalAiAssignments }> {
  return request(`/local-ai/assignments/${encodeURIComponent(capability)}`, {
    method: 'DELETE'
  });
}
