import { z } from 'zod';

export type AiCapabilityId =
  | 'incident-intelligence'
  | 'change-risk'
  | 'release-readiness'
  | 'release-notes'
  | 'repository-qa';

export type AiOrchestrationStatus =
  | 'COMPLETED'
  | 'OLLAMA_UNAVAILABLE'
  | 'MODEL_NOT_INSTALLED'
  | 'INFERENCE_TIMEOUT'
  | 'INVALID_OUTPUT'
  | 'MISSING_EVIDENCE';

export const IncidentIntelligenceSchema = z.object({
  incidentSummary: z.string().min(1),
  probableRootCause: z.string().min(1),
  affectedComponent: z.string().min(1),
  failureClassification: z.string().min(1),
  evidenceReferences: z.array(z.string()).default([]),
  investigationSteps: z.array(z.string()).min(1),
  suggestedRemediation: z.string().min(1),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  uncertaintyNote: z.string().min(1)
});

export type IncidentIntelligenceResult = z.infer<typeof IncidentIntelligenceSchema>;

export const ChangeRiskAssessmentSchema = z.object({
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  riskRationale: z.string().min(1),
  affectedFiles: z.array(z.string()).default([]),
  securitySensitivities: z.array(z.string()).default([]),
  evidenceReferences: z.array(z.string()).default([]),
  recommendedTests: z.array(z.string()).default([]),
  reviewChecklist: z.array(z.string()).default([])
});

export type ChangeRiskAssessmentResult = z.infer<typeof ChangeRiskAssessmentSchema>;

export const ReleaseReadinessAdviceSchema = z.object({
  releaseSummary: z.string().min(1),
  verifiedEvidence: z.array(z.string()).default([]),
  blockingConditions: z.array(z.string()).default([]),
  nonBlockingWarnings: z.array(z.string()).default([]),
  missingValidation: z.array(z.string()).default([]),
  recommendedNextSteps: z.array(z.string()).default([])
});

export type ReleaseReadinessAdviceResult = z.infer<typeof ReleaseReadinessAdviceSchema>;

export const ReleaseNotesDraftSchema = z.object({
  title: z.string().min(1),
  audience: z.enum(['technical', 'user-facing']),
  markdown: z.string().min(1),
  breakingChanges: z.array(z.string()).default([]),
  bugFixes: z.array(z.string()).default([]),
  securityChanges: z.array(z.string()).default([]),
  sourceReferences: z.array(z.string()).default([])
});

export type ReleaseNotesDraftResult = z.infer<typeof ReleaseNotesDraftSchema>;

export const RepositoryQaResponseSchema = z.object({
  answer: z.string().min(1),
  evidenceReferences: z.array(z.string()).default([]),
  uncertainty: z.string().min(1),
  followUpSuggestions: z.array(z.string()).default([])
});

export type RepositoryQaResult = z.infer<typeof RepositoryQaResponseSchema>;

export interface AiOrchestrationEnvelope<T> {
  capability: AiCapabilityId;
  aiGenerated: true;
  advisoryOnly: true;
  model: string;
  generatedAt: string;
  latencyMs: number;
  status: AiOrchestrationStatus;
  data: T | null;
  error?: string;
  ungroundedReferencesRemoved?: number;
}

export interface AiRuntimeMetrics {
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
