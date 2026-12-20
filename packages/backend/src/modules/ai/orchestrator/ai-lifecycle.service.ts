import { aiOrchestratorService, AiOrchestratorService } from './ai-orchestrator.service.js';
import {
  IncidentIntelligenceSchema,
  ChangeRiskAssessmentSchema,
  ReleaseReadinessAdviceSchema,
  ReleaseNotesDraftSchema,
  RepositoryQaResponseSchema,
  type AiOrchestrationEnvelope,
  type IncidentIntelligenceResult,
  type ChangeRiskAssessmentResult,
  type ReleaseReadinessAdviceResult,
  type ReleaseNotesDraftResult,
  type RepositoryQaResult
} from './ai-orchestrator.types.js';
import { analysisRepository, AnalysisRepository } from '../../../database/repositories/analysis.repository.js';
import { aiRepository, AiRepository } from '../../../database/repositories/ai.repository.js';
import { monitoringRepository, MonitoringRepository } from '../../../database/repositories/monitoring.repository.js';

export class AiLifecycleService {
  constructor(
    private readonly orchestrator: AiOrchestratorService = aiOrchestratorService,
    private readonly analysisRepo: AnalysisRepository = analysisRepository,
    private readonly aiRepo: AiRepository = aiRepository,
    private readonly monRepo: MonitoringRepository = monitoringRepository
  ) {}

  private parseEvidence(rawJson: string): Array<{ lineNumber: number; ruleId?: string; content: string }> {
    try {
      const parsed = JSON.parse(rawJson);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  public async investigateIncident(input: {
    owner?: string;
    repo?: string;
    runId?: number;
    workflowName?: string;
    jobName?: string;
    logExcerpt?: string;
    analysisId?: string;
  }): Promise<AiOrchestrationEnvelope<IncidentIntelligenceResult>> {
    const storedAnalysis = input.analysisId ? this.analysisRepo.findById(input.analysisId) : null;
    const recentAnalyses = !storedAnalysis
      ? this.analysisRepo.findMany({ page: 1, perPage: 3 }).records
      : [];

    const primary = storedAnalysis || recentAnalyses.find((a) => !input.runId || a.run_id === input.runId) || null;
    const primaryEvidence = primary ? this.parseEvidence(primary.evidence_json) : [];
    const evidenceTokens: string[] = [];
    if (input.owner && input.repo) evidenceTokens.push(`${input.owner}/${input.repo}`);
    if (input.runId) evidenceTokens.push(String(input.runId));
    if (input.workflowName) evidenceTokens.push(input.workflowName);
    if (input.jobName) evidenceTokens.push(input.jobName);
    if (primary) {
      evidenceTokens.push(primary.id, primary.workflow_name, primary.job_name, primary.failure_category, String(primary.run_id));
      for (const ev of primaryEvidence) {
        if (ev.ruleId) evidenceTokens.push(ev.ruleId);
        evidenceTokens.push(`Line ${ev.lineNumber}`);
      }
    }

    if (!primary && !input.logExcerpt?.trim()) {
      return {
        capability: 'incident-intelligence',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'MISSING_EVIDENCE',
        data: null,
        error: 'No workflow failure analysis or log excerpt was provided.'
      };
    }

    const contextLines = [
      `Repository: ${input.owner || 'unknown'}/${input.repo || 'unknown'}`,
      `Workflow: ${input.workflowName || primary?.workflow_name || 'unknown'} (Run #${input.runId || primary?.run_id || 'N/A'})`,
      `Job: ${input.jobName || primary?.job_name || 'unknown'}`,
      primary ? `Deterministic Category: ${primary.failure_category} (${primary.severity})` : '',
      primary ? `Deterministic Summary: ${primary.summary}` : '',
      primaryEvidence.length
        ? `Deterministic Evidence:\n${primaryEvidence.map((e) => `- Line ${e.lineNumber} [${e.ruleId || 'RULE'}]: ${e.content}`).join('\n')}`
        : '',
      input.logExcerpt ? `Sanitized Log Excerpt:\n${input.logExcerpt}` : ''
    ].filter(Boolean).join('\n\n');

    return this.orchestrator.executeStructured({
      capability: 'incident-intelligence',
      systemPrompt:
        'You are Releascope Incident Intelligence. Analyze only the verified CI evidence provided. Never invent log lines or evidence references. Output valid JSON matching the schema: { incidentSummary, probableRootCause, affectedComponent, failureClassification, evidenceReferences: string[], investigationSteps: string[], suggestedRemediation, confidence: "HIGH"|"MEDIUM"|"LOW", uncertaintyNote }.',
      userPrompt: contextLines,
      schema: IncidentIntelligenceSchema,
      allowedEvidenceTokens: evidenceTokens,
      referenceFields: ['evidenceReferences']
    });
  }

  public async assessChangeRisk(input: {
    owner?: string;
    repo?: string;
    commitSha?: string;
    branch?: string;
    commitMessage?: string;
    changedFiles?: Array<{ filename: string; status: string; patch?: string }>;
  }): Promise<AiOrchestrationEnvelope<ChangeRiskAssessmentResult>> {
    const stored = input.owner && input.repo && input.commitSha
      ? this.aiRepo.getAnalysisByRepoAndSha(input.owner, input.repo, input.commitSha)
      : null;

    const files = input.changedFiles || [];
    if (!stored && files.length === 0 && !input.commitMessage) {
      return {
        capability: 'change-risk',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'MISSING_EVIDENCE',
        data: null,
        error: 'No commit diff, changed files, or stored commit analysis found for risk assessment.'
      };
    }

    const evidenceTokens: string[] = [];
    if (input.commitSha) evidenceTokens.push(input.commitSha, input.commitSha.slice(0, 7));
    if (input.branch) evidenceTokens.push(input.branch);
    for (const f of files) evidenceTokens.push(f.filename);
    if (stored) {
      evidenceTokens.push(stored.commitSha, stored.commitSha.slice(0, 7), stored.branch);
      for (const f of stored.findings) evidenceTokens.push(f.filePath, f.id);
    }

    const context = [
      `Repository: ${input.owner || stored?.repoOwner || 'unknown'}/${input.repo || stored?.repoName || 'unknown'}`,
      `Branch: ${input.branch || stored?.branch || 'unknown'}`,
      `Commit: ${input.commitSha || stored?.commitSha || 'unknown'}`,
      `Message: ${input.commitMessage || stored?.commitMessage || 'N/A'}`,
      files.length > 0
        ? `Changed Files:\n${files.map((f) => `File: ${f.filename} (${f.status})\n${f.patch || ''}`).join('\n---\n')}`
        : '',
      stored?.findings?.length
        ? `Stored Findings:\n${stored.findings.map((f) => `- ${f.id} (${f.severity}) ${f.filePath}: ${f.title}`).join('\n')}`
        : ''
    ].filter(Boolean).join('\n\n');

    return this.orchestrator.executeStructured({
      capability: 'change-risk',
      systemPrompt:
        'You are Releascope Change Risk Advisor. Assess change risk strictly from the provided commit diff and findings. Never fabricate file paths or test results. Output valid JSON: { riskLevel: "LOW"|"MEDIUM"|"HIGH"|"CRITICAL", riskRationale, affectedFiles: string[], securitySensitivities: string[], evidenceReferences: string[], recommendedTests: string[], reviewChecklist: string[] }.',
      userPrompt: context,
      schema: ChangeRiskAssessmentSchema,
      allowedEvidenceTokens: evidenceTokens,
      referenceFields: ['evidenceReferences', 'affectedFiles']
    });
  }

  public async adviseReleaseReadiness(input: {
    owner?: string;
    repo?: string;
    ciStatus?: string;
    policyDecision?: string;
    analysisId?: string;
  }): Promise<AiOrchestrationEnvelope<ReleaseReadinessAdviceResult>> {
    const recentAnalyses = this.analysisRepo.findMany({ page: 1, perPage: 5 }).records;
    const recentAi = this.aiRepo.listAnalyses({ page: 1, perPage: 5 }).analyses;
    const targetAnalysis = input.analysisId ? this.analysisRepo.findById(input.analysisId) : recentAnalyses[0];

    if (!targetAnalysis && recentAi.length === 0 && !input.ciStatus) {
      return {
        capability: 'release-readiness',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'MISSING_EVIDENCE',
        data: null,
        error: 'No CI runs, deterministic analyses, or policy records exist to evaluate release readiness.'
      };
    }

    const evidenceTokens: string[] = [];
    if (input.owner && input.repo) evidenceTokens.push(`${input.owner}/${input.repo}`);
    if (input.ciStatus) evidenceTokens.push(input.ciStatus);
    if (input.policyDecision) evidenceTokens.push(input.policyDecision);
    if (targetAnalysis) {
      evidenceTokens.push(targetAnalysis.id, targetAnalysis.workflow_name, targetAnalysis.failure_category, targetAnalysis.severity);
    }
    for (const a of recentAi) {
      evidenceTokens.push(a.commitSha, a.commitSha.slice(0, 7), a.finalAssessment.status);
    }

    const context = [
      `Repository: ${input.owner || 'workspace'}/${input.repo || 'all'}`,
      `Authoritative CI Status: ${input.ciStatus || (targetAnalysis ? 'FAILURE' : 'UNKNOWN')}`,
      `Authoritative Policy Gate: ${input.policyDecision || (targetAnalysis ? 'BLOCKED' : 'UNVERIFIED')}`,
      targetAnalysis
        ? `Latest Deterministic Analysis (${targetAnalysis.id}): ${targetAnalysis.workflow_name} / ${targetAnalysis.job_name} — ${targetAnalysis.failure_category} (${targetAnalysis.severity}): ${targetAnalysis.summary}`
        : 'No deterministic failure record.',
      recentAi.length > 0
        ? `Recent AI Commit Reviews:\n${recentAi.map((a) => `- ${a.commitSha.slice(0, 7)} (${a.repoOwner}/${a.repoName}): ${a.finalAssessment.status} — ${a.finalAssessment.summary}`).join('\n')}`
        : ''
    ].filter(Boolean).join('\n\n');

    return this.orchestrator.executeStructured({
      capability: 'release-readiness',
      systemPrompt:
        'You are Releascope Release Readiness Advisor. Explain the release readiness state strictly from verified CI and deterministic policy evidence. You are advisory only and must never claim a blocked release is approved. Output valid JSON: { releaseSummary, verifiedEvidence: string[], blockingConditions: string[], nonBlockingWarnings: string[], missingValidation: string[], recommendedNextSteps: string[] }.',
      userPrompt: context,
      schema: ReleaseReadinessAdviceSchema,
      allowedEvidenceTokens: evidenceTokens,
      referenceFields: ['verifiedEvidence']
    });
  }

  public async generateReleaseNotes(input: {
    owner?: string;
    repo?: string;
    audience?: 'technical' | 'user-facing';
  }): Promise<AiOrchestrationEnvelope<ReleaseNotesDraftResult>> {
    const events = this.monRepo.listEvents({ page: 1, perPage: 10 }).events;
    const aiAnalyses = this.aiRepo.listAnalyses({
      repoOwner: input.owner,
      repoName: input.repo,
      page: 1,
      perPage: 10
    }).analyses;

    const filteredEvents = input.owner && input.repo
      ? events.filter((e) => e.repo_owner === input.owner && e.repo_name === input.repo)
      : events;

    if (filteredEvents.length === 0 && aiAnalyses.length === 0) {
      return {
        capability: 'release-notes',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'MISSING_EVIDENCE',
        data: null,
        error: 'No verified commits, monitoring events, or commit analyses exist to generate release notes.'
      };
    }

    const evidenceTokens: string[] = [];
    for (const ev of filteredEvents) evidenceTokens.push(ev.commit_sha, ev.commit_sha.slice(0, 7), ev.branch);
    for (const a of aiAnalyses) evidenceTokens.push(a.commitSha, a.commitSha.slice(0, 7), a.branch);

    const audience = input.audience === 'user-facing' ? 'user-facing' : 'technical';
    const context = [
      `Target Audience: ${audience}`,
      `Repository: ${input.owner || 'all'}/${input.repo || 'all'}`,
      filteredEvents.length > 0
        ? `Verified Commit Events:\n${filteredEvents.map((e) => `- ${e.commit_sha.slice(0, 7)} (${e.repo_owner}/${e.repo_name}:${e.branch}): ${e.commit_message.split('\n')[0]}`).join('\n')}`
        : '',
      aiAnalyses.length > 0
        ? `Verified Commit Reviews:\n${aiAnalyses.map((a) => `- ${a.commitSha.slice(0, 7)}: ${a.commitSummary.title} — ${a.finalAssessment.status}`).join('\n')}`
        : ''
    ].filter(Boolean).join('\n\n');

    return this.orchestrator.executeStructured({
      capability: 'release-notes',
      systemPrompt:
        'You are Releascope Release Notes Generator. Generate draft release notes strictly from the listed commits and verified reviews. Do not invent features or fixes. Every sourceReferences entry must match a commit SHA from the input. Output valid JSON: { title, audience: "technical"|"user-facing", markdown, breakingChanges: string[], bugFixes: string[], securityChanges: string[], sourceReferences: string[] }.',
      userPrompt: context,
      schema: ReleaseNotesDraftSchema,
      allowedEvidenceTokens: evidenceTokens,
      referenceFields: ['sourceReferences']
    });
  }

  public async answerRepositoryQuestion(input: {
    question: string;
    owner?: string;
    repo?: string;
  }): Promise<AiOrchestrationEnvelope<RepositoryQaResult>> {
    const q = input.question.trim();
    if (!q) {
      return {
        capability: 'repository-qa',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'MISSING_EVIDENCE',
        data: null,
        error: 'A repository question is required.'
      };
    }

    const events = this.monRepo.listEvents({ page: 1, perPage: 10 }).events;
    const analyses = this.analysisRepo.findMany({ page: 1, perPage: 10 }).records;
    const aiAnalyses = this.aiRepo.listAnalyses({
      repoOwner: input.owner,
      repoName: input.repo,
      page: 1,
      perPage: 10
    }).analyses;

    if (events.length === 0 && analyses.length === 0 && aiAnalyses.length === 0) {
      return {
        capability: 'repository-qa',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'MISSING_EVIDENCE',
        data: null,
        error: 'No repository monitoring events, CI analyses, or commit reviews are currently stored to answer this question.'
      };
    }

    const evidenceTokens: string[] = [];
    for (const ev of events) evidenceTokens.push(ev.commit_sha, ev.commit_sha.slice(0, 7), `${ev.repo_owner}/${ev.repo_name}`, ev.branch);
    for (const an of analyses) evidenceTokens.push(an.id, an.workflow_name, an.failure_category, String(an.run_id));
    for (const ai of aiAnalyses) evidenceTokens.push(ai.commitSha, ai.commitSha.slice(0, 7), `${ai.repoOwner}/${ai.repoName}`);

    const context = [
      `Engineer Question: ${q}`,
      events.length > 0
        ? `Recent Monitoring Events:\n${events.map((e) => `- ${e.repo_owner}/${e.repo_name}@${e.commit_sha.slice(0, 7)} (${e.branch}): ${e.commit_message.split('\n')[0]}`).join('\n')}`
        : '',
      analyses.length > 0
        ? `Recent Deterministic Failure Analyses:\n${analyses.map((a) => `- [${a.id}] ${a.workflow_name} (${a.failure_category}/${a.severity}): ${a.summary}`).join('\n')}`
        : '',
      aiAnalyses.length > 0
        ? `Recent AI Commit Reviews:\n${aiAnalyses.map((a) => `- ${a.repoOwner}/${a.repoName}@${a.commitSha.slice(0, 7)}: ${a.commitSummary.title} [${a.finalAssessment.status}]`).join('\n')}`
        : ''
    ].filter(Boolean).join('\n\n');

    return this.orchestrator.executeStructured({
      capability: 'repository-qa',
      systemPrompt:
        'You are Releascope Repository Intelligence. Answer the question strictly using the retrieved repository, monitoring, and analysis records provided. If the records do not contain the answer, state that clearly in uncertainty. Never invent files or commits. Output valid JSON: { answer, evidenceReferences: string[], uncertainty, followUpSuggestions: string[] }.',
      userPrompt: context,
      schema: RepositoryQaResponseSchema,
      allowedEvidenceTokens: evidenceTokens,
      referenceFields: ['evidenceReferences']
    });
  }
}

export const aiLifecycleService = new AiLifecycleService();
