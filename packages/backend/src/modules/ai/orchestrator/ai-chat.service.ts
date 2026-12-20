import { z } from 'zod';
import {
  aiChatRepository,
  AiChatRepository,
  type ChatContextType,
  type AiChatConversationRecord,
  type AiChatMessageRecord
} from '../../../database/repositories/ai-chat.repository.js';
import { monitoringRepository, MonitoringRepository } from '../../../database/repositories/monitoring.repository.js';
import { analysisRepository, AnalysisRepository } from '../../../database/repositories/analysis.repository.js';
import { aiRepository, AiRepository } from '../../../database/repositories/ai.repository.js';
import { aiOrchestratorService, AiOrchestratorService } from './ai-orchestrator.service.js';
import { githubWorkspaceService, GitHubWorkspaceService, type ScopeCoverageReport } from './github-workspace.service.js';
import { modelCapabilitiesService } from '../../ollama-management/model-capabilities.service.js';
import type { WorkspaceScopeMode, WorkspacePreferences } from '../../../database/repositories/ai-workspace.repository.js';
import { AppError } from '../../../middleware/errorHandler.js';

const MAX_USER_MESSAGE_CHARS = 4000;
const MAX_HISTORY_MESSAGES = 6;

const ALLOWED_SUGGESTED_ROUTES = new Set([
  '/app',
  '/app/monitoring',
  '/app/explorer',
  '/app/history',
  '/app/ai-intelligence',
  '/app/methodology',
  '/app/settings',
  '/app/code-studio'
]);

function normalizeAiReply(raw: unknown): Record<string, unknown> | unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const obj = { ...(raw as Record<string, unknown>) };

  const formatValue = (val: unknown): string => {
    if (typeof val === 'string') return val.trim();
    if (Array.isArray(val)) return val.map((item) => `- ${formatValue(item)}`).join('\n');
    if (val && typeof val === 'object') {
      return Object.entries(val as Record<string, unknown>)
        .map(([k, v]) => `**${k}**: ${formatValue(v)}`)
        .join('\n');
    }
    return val != null ? String(val) : '';
  };

  let replyText = typeof obj.reply === 'string' ? obj.reply.trim() : formatValue(obj.reply);
  if (!replyText) {
    for (const key of ['answer', 'response', 'summary', 'content', 'message', 'releaseNotes', 'release_notes']) {
      if (obj[key] !== undefined) {
        replyText = formatValue(obj[key]);
        if (replyText) break;
      }
    }
  }
  if (!replyText) {
    const rest = Object.entries(obj).filter(
      ([k]) => k !== 'evidenceReferences' && k !== 'uncertainty' && k !== 'suggestedActions'
    );
    if (rest.length > 0) {
      replyText = rest.map(([k, v]) => `### ${k}\n${formatValue(v)}`).join('\n\n');
    }
  }

  obj.reply = replyText;
  if (!Array.isArray(obj.evidenceReferences)) obj.evidenceReferences = [];
  if (!Array.isArray(obj.suggestedActions)) obj.suggestedActions = [];
  if (typeof obj.uncertainty !== 'string' || !obj.uncertainty.trim()) {
    obj.uncertainty = 'Advisory generated from retrieved repository evidence.';
  }
  return obj;
}

const AiChatOutputSchema = z.preprocess(
  normalizeAiReply,
  z.object({
    reply: z.string().min(1),
    evidenceReferences: z
      .array(z.unknown())
      .optional()
      .default([])
      .transform((arr) =>
        arr
          .map((item) => (typeof item === 'string' ? item.trim() : item != null ? JSON.stringify(item) : ''))
          .filter(Boolean)
      ),
    uncertainty: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v && v.trim() ? v.trim() : 'Advisory generated from retrieved repository evidence.')),
    suggestedActions: z
      .array(z.unknown())
      .optional()
      .default([])
      .transform((arr) =>
        arr.filter(
          (item): item is { label: string; route: string } =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as Record<string, unknown>).label === 'string' &&
                String((item as Record<string, unknown>).label).trim().length > 0 &&
                typeof (item as Record<string, unknown>).route === 'string' &&
                String((item as Record<string, unknown>).route).trim().length > 0
            )
        )
      )
  })
);

export interface ChatContextOptionsResponse {
  repositories: Array<{ fullName: string; defaultBranch: string }>;
  analyses: Array<{ id: string; label: string; category: string; severity: string }>;
  commits: Array<{ sha: string; repoFullName: string; title: string; status: string }>;
}

export class AiChatService {
  constructor(
    private readonly chatRepo: AiChatRepository = aiChatRepository,
    private readonly orchestrator: AiOrchestratorService = aiOrchestratorService,
    private readonly monRepo: MonitoringRepository = monitoringRepository,
    private readonly analysisRepo: AnalysisRepository = analysisRepository,
    private readonly aiRepo: AiRepository = aiRepository,
    private readonly workspaceSvc: GitHubWorkspaceService = githubWorkspaceService
  ) {}

  public getContextOptions(): ChatContextOptionsResponse {
    const repos = this.monRepo.getAllRepositories().map((r) => ({
      fullName: r.full_name,
      defaultBranch: r.default_branch
    }));

    const analyses = this.analysisRepo.findMany({ page: 1, perPage: 12 }).records.map((a) => ({
      id: a.id,
      label: `${a.workflow_name} (${a.job_name}) — Run #${a.run_id}`,
      category: a.failure_category,
      severity: a.severity
    }));

    const commits = this.aiRepo.listAnalyses({ page: 1, perPage: 12 }).analyses.map((c) => ({
      sha: c.commitSha,
      repoFullName: `${c.repoOwner}/${c.repoName}`,
      title: c.commitSummary.title,
      status: c.finalAssessment.status
    }));

    return { repositories: repos, analyses, commits };
  }

  public listConversations(): AiChatConversationRecord[] {
    return this.chatRepo.listConversations();
  }

  public getConversationWithMessages(id: string): {
    conversation: AiChatConversationRecord;
    messages: AiChatMessageRecord[];
  } | null {
    const conversation = this.chatRepo.getConversationById(id);
    if (!conversation) return null;
    const messages = this.chatRepo.listMessages(id);
    return { conversation, messages };
  }

  public validateContextSelection(contextType: ChatContextType, contextId?: string | null): string | null {
    if (contextType === 'general') {
      return 'General Engineering';
    }
    const cleanId = contextId?.trim();
    if (!cleanId) {
      throw new AppError(`contextId is required for contextType '${contextType}'.`, 400, 'INVALID_CHAT_CONTEXT');
    }

    if (contextType === 'repository') {
      const repos = this.monRepo.getAllRepositories();
      const match = repos.find((r) => r.full_name.toLowerCase() === cleanId.toLowerCase());
      if (!match) {
        throw new AppError(`Connected repository '${cleanId}' was not found.`, 400, 'INVALID_CHAT_CONTEXT');
      }
      return match.full_name;
    }

    if (contextType === 'analysis') {
      const record = this.analysisRepo.findById(cleanId);
      if (!record) {
        throw new AppError(`Analysis record '${cleanId}' was not found.`, 400, 'INVALID_CHAT_CONTEXT');
      }
      return `${record.workflow_name} (${record.failure_category})`;
    }

    if (contextType === 'commit') {
      const allCommits = this.aiRepo.listAnalyses({ page: 1, perPage: 30 }).analyses;
      const match = allCommits.find((c) => c.commitSha === cleanId || c.commitSha.startsWith(cleanId));
      if (!match) {
        throw new AppError(`Commit analysis '${cleanId}' was not found.`, 400, 'INVALID_CHAT_CONTEXT');
      }
      return `${match.repoOwner}/${match.repoName}@${match.commitSha.slice(0, 7)}`;
    }

    if (contextType === 'branch' || contextType === 'workflow_run') {
      return cleanId;
    }

    throw new AppError(`Unsupported contextType '${contextType}'.`, 400, 'INVALID_CHAT_CONTEXT');
  }

  public createConversation(input: {
    title?: string;
    contextType?: ChatContextType;
    contextId?: string | null;
  }): AiChatConversationRecord {
    const contextType: ChatContextType = input.contextType || 'general';
    const contextLabel = this.validateContextSelection(contextType, input.contextId);
    return this.chatRepo.createConversation({
      title: input.title || 'New Engineering Investigation',
      contextType,
      contextId: input.contextId ?? null,
      contextLabel
    });
  }

  public deleteConversation(id: string): boolean {
    return this.chatRepo.deleteConversation(id);
  }

  private buildGroundedContext(
    contextType: ChatContextType,
    contextId: string | null
  ): {
    groundingMode: 'general' | 'repository_evidence';
    contextText: string;
    evidenceTokens: string[];
    hasEvidence: boolean;
  } {
    if (contextType === 'general') {
      return {
        groundingMode: 'general',
        contextText: 'Mode: General Software Engineering & DevOps Advisory (no repository records attached).',
        evidenceTokens: [],
        hasEvidence: true
      };
    }

    const evidenceTokens: string[] = [];
    const lines: string[] = [];

    if (contextType === 'repository' && contextId) {
      const [owner, repo] = contextId.split('/');
      const events = this.monRepo
        .listEvents({ page: 1, perPage: 8 })
        .events.filter((e) => `${e.repo_owner}/${e.repo_name}`.toLowerCase() === contextId.toLowerCase());
      const analyses = this.analysisRepo
        .findMany({ page: 1, perPage: 8 })
        .records.filter((a) => `${a.repo_owner}/${a.repo_name}`.toLowerCase() === contextId.toLowerCase());
      const commits = this.aiRepo.listAnalyses({ repoOwner: owner, repoName: repo, page: 1, perPage: 8 }).analyses;

      evidenceTokens.push(contextId);
      for (const e of events) {
        evidenceTokens.push(e.commit_sha, e.commit_sha.slice(0, 7), e.branch);
        lines.push(`Event: ${e.repo_owner}/${e.repo_name}@${e.commit_sha.slice(0, 7)} (${e.branch}) — ${e.commit_message.split('\n')[0]}`);
      }
      for (const a of analyses) {
        evidenceTokens.push(a.id, a.workflow_name, a.failure_category, String(a.run_id));
        lines.push(`Failure Analysis [${a.id}]: ${a.workflow_name} / ${a.job_name} (${a.failure_category}, ${a.severity}) — ${a.summary}`);
      }
      for (const c of commits) {
        evidenceTokens.push(c.commitSha, c.commitSha.slice(0, 7), c.finalAssessment.status);
        lines.push(`Commit Review ${c.commitSha.slice(0, 7)}: ${c.commitSummary.title} [${c.finalAssessment.status}]`);
      }

      return {
        groundingMode: 'repository_evidence',
        contextText: lines.join('\n'),
        evidenceTokens,
        hasEvidence: lines.length > 0
      };
    }

    if (contextType === 'analysis' && contextId) {
      const a = this.analysisRepo.findById(contextId);
      if (!a) {
        return { groundingMode: 'repository_evidence', contextText: '', evidenceTokens: [], hasEvidence: false };
      }
      evidenceTokens.push(a.id, a.workflow_name, a.job_name, a.failure_category, String(a.run_id), `${a.repo_owner}/${a.repo_name}`);
      lines.push(
        `Deterministic Analysis [${a.id}] for ${a.repo_owner}/${a.repo_name} (Run #${a.run_id}, Branch: ${a.branch})`,
        `Workflow: ${a.workflow_name} · Job: ${a.job_name}`,
        `Category: ${a.failure_category} · Severity: ${a.severity} · Match: ${a.match_strength}`,
        `Summary: ${a.summary}`,
        `Evidence JSON: ${a.evidence_json}`
      );
      return {
        groundingMode: 'repository_evidence',
        contextText: lines.join('\n'),
        evidenceTokens,
        hasEvidence: true
      };
    }

    if (contextType === 'commit' && contextId) {
      const allCommits = this.aiRepo.listAnalyses({ page: 1, perPage: 30 }).analyses;
      const c = allCommits.find((item) => item.commitSha === contextId || item.commitSha.startsWith(contextId));
      if (!c) {
        return { groundingMode: 'repository_evidence', contextText: '', evidenceTokens: [], hasEvidence: false };
      }
      evidenceTokens.push(c.commitSha, c.commitSha.slice(0, 7), `${c.repoOwner}/${c.repoName}`, c.branch, c.finalAssessment.status);
      for (const f of c.findings) evidenceTokens.push(f.filePath, f.id);
      lines.push(
        `AI Commit Review for ${c.repoOwner}/${c.repoName}@${c.commitSha.slice(0, 7)} (${c.branch})`,
        `Title: ${c.commitSummary.title}`,
        `CI Status: ${c.ciStatus} · Policy Gate: ${c.finalAssessment.status}`,
        `Assessment: ${c.finalAssessment.summary}`,
        ...c.findings.map((f) => `Finding ${f.id} (${f.severity}) ${f.filePath}: ${f.title}`)
      );
      return {
        groundingMode: 'repository_evidence',
        contextText: lines.join('\n'),
        evidenceTokens,
        hasEvidence: true
      };
    }

    // workflow_run or branch fallback from stored records
    const allAnalyses = this.analysisRepo.findMany({ page: 1, perPage: 10 }).records;
    const allEvents = this.monRepo.listEvents({ page: 1, perPage: 10 }).events;
    for (const a of allAnalyses) {
      if (String(a.run_id) === contextId || a.branch === contextId) {
        evidenceTokens.push(a.id, a.workflow_name, a.failure_category, String(a.run_id));
        lines.push(`Analysis [${a.id}] Run #${a.run_id}: ${a.workflow_name} (${a.failure_category}) — ${a.summary}`);
      }
    }
    for (const e of allEvents) {
      if (e.branch === contextId) {
        evidenceTokens.push(e.commit_sha, e.commit_sha.slice(0, 7), e.branch);
        lines.push(`Event ${e.repo_owner}/${e.repo_name}@${e.commit_sha.slice(0, 7)} (${e.branch}): ${e.commit_message.split('\n')[0]}`);
      }
    }

    return {
      groundingMode: 'repository_evidence',
      contextText: lines.join('\n'),
      evidenceTokens,
      hasEvidence: lines.length > 0
    };
  }

  public async sendMessage(
    conversationId: string,
    input: {
      message: string;
      contextType?: ChatContextType;
      contextId?: string | null;
      scopeMode?: WorkspaceScopeMode;
      selectedRepos?: string[];
      branchByRepo?: Record<string, string>;
      preferences?: Partial<WorkspacePreferences>;
      attachments?: Array<{
        name: string;
        mimeType?: string;
        kind?: 'image' | 'text' | 'binary';
        sizeBytes?: number;
        content?: string;
      }>;
    }
  ): Promise<{
    conversation: AiChatConversationRecord;
    userMessage: AiChatMessageRecord;
    assistantMessage: AiChatMessageRecord;
  }> {
    const conv = this.chatRepo.getConversationById(conversationId);
    if (!conv) {
      throw new AppError(`Conversation '${conversationId}' not found.`, 404, 'CONVERSATION_NOT_FOUND');
    }

    const rawAttachments = Array.isArray(input.attachments) ? input.attachments.slice(0, 5) : [];
    const rawMessageInput = typeof input.message === 'string' ? input.message.trim() : '';
    const rawMessage = rawMessageInput || (rawAttachments.length > 0 ? 'Analyze the attached file(s).' : '');
    if (!rawMessage) {
      throw new AppError('Message content cannot be empty.', 400, 'EMPTY_MESSAGE');
    }
    if (rawMessage.length > MAX_USER_MESSAGE_CHARS) {
      throw new AppError(
        `Message exceeds maximum length of ${MAX_USER_MESSAGE_CHARS} characters.`,
        400,
        'MESSAGE_TOO_LARGE'
      );
    }

    const imagePayloads: string[] = [];
    const attachmentContextLines: string[] = [];
    const attachmentEvidenceTokens: string[] = [];
    const storedAttachments: Array<{ name: string; mimeType: string; kind: 'image' | 'text' | 'binary'; sizeBytes: number }> = [];

    for (const att of rawAttachments) {
      if (!att || typeof att.name !== 'string' || !att.name.trim()) continue;
      const safeName = att.name.trim().slice(0, 160);
      const mimeType = typeof att.mimeType === 'string' && att.mimeType.trim() ? att.mimeType.trim() : 'application/octet-stream';
      const kind: 'image' | 'text' | 'binary' =
        att.kind === 'image' || mimeType.startsWith('image/')
          ? 'image'
          : att.kind === 'text' || mimeType.startsWith('text/')
            ? 'text'
            : 'binary';
      const sizeBytes = typeof att.sizeBytes === 'number' && Number.isFinite(att.sizeBytes) ? Math.max(0, att.sizeBytes) : 0;

      storedAttachments.push({ name: safeName, mimeType, kind, sizeBytes });
      attachmentEvidenceTokens.push(safeName);

      if (kind === 'image' && typeof att.content === 'string' && att.content.trim()) {
        const base64 = att.content.replace(/^data:[^;]+;base64,/, '').trim();
        if (base64.length > 0 && base64.length <= 7_000_000) {
          imagePayloads.push(base64);
          attachmentContextLines.push(`[Attached Image: ${safeName} (${mimeType}, ${sizeBytes} bytes) — passed via local vision input]`);
        }
      } else if (kind === 'text' && typeof att.content === 'string') {
        const sanitizedText = this.orchestrator.sanitizeUntrustedText(att.content, 24000);
        attachmentContextLines.push(`<attached_file name="${safeName}" mime="${mimeType}">\n${sanitizedText}\n</attached_file>`);
      } else {
        attachmentContextLines.push(`[Attached Binary File: ${safeName} (${mimeType}, ${sizeBytes} bytes) — non-text binary content not decoded]`);
      }
    }

    let activeContextType = conv.contextType;
    let activeContextId = conv.contextId;
    if (input.contextType && (input.contextType !== conv.contextType || input.contextId !== conv.contextId)) {
      const label = this.validateContextSelection(input.contextType, input.contextId);
      this.chatRepo.updateConversationContext(conv.id, input.contextType, input.contextId ?? null, label);
      activeContextType = input.contextType;
      activeContextId = input.contextId ?? null;
    }

    const sanitizedUserContent = this.orchestrator.sanitizeUntrustedText(rawMessage, MAX_USER_MESSAGE_CHARS);
    const userMessage = this.chatRepo.addMessage({
      conversationId: conv.id,
      role: 'user',
      content: sanitizedUserContent,
      status: 'COMPLETED',
      metadata:
        storedAttachments.length > 0
          ? {
              advisoryOnly: true,
              groundingMode: 'general',
              evidenceReferences: [],
              suggestedActions: [],
              attachments: storedAttachments
            }
          : null
    });

    this.chatRepo.updateConversationTitleIfDefault(conv.id, sanitizedUserContent.split('\n')[0]);

    let grounded: {
      groundingMode: 'general' | 'repository_evidence';
      contextText: string;
      evidenceTokens: string[];
      hasEvidence: boolean;
      coverage?: ScopeCoverageReport;
    };

    if (input.scopeMode && (input.scopeMode === 'entire_github' || (input.selectedRepos && input.selectedRepos.length > 0))) {
      const scopeLabel =
        input.scopeMode === 'entire_github'
          ? 'Entire GitHub Scope'
          : input.selectedRepos && input.selectedRepos.length === 1
            ? input.selectedRepos[0]
            : `${input.selectedRepos?.length || 0} Repositories`;
      if (conv.contextType === 'general') {
        this.chatRepo.updateConversationContext(
          conv.id,
          'repository',
          input.selectedRepos?.[0] || 'entire_github',
          scopeLabel
        );
      }
      const scopeRes = await this.workspaceSvc.buildScopeContext({
        scopeMode: input.scopeMode,
        selectedRepos: input.selectedRepos || [],
        branchByRepo: input.branchByRepo,
        preferences: input.preferences
      });
      grounded = {
        groundingMode: 'repository_evidence',
        contextText: [
          `Scope Mode: ${input.scopeMode}`,
          input.preferences?.analysisFocus ? `Analysis Focus: ${input.preferences.analysisFocus}` : '',
          input.preferences?.timeRange ? `Time Window: ${input.preferences.timeRange}` : '',
          input.preferences?.evidenceMode ? `Evidence Detail: ${input.preferences.evidenceMode}` : '',
          scopeRes.contextText
        ].filter(Boolean).join('\n'),
        evidenceTokens: scopeRes.evidenceTokens,
        hasEvidence: scopeRes.hasEvidence,
        coverage: scopeRes.coverage
      };
    } else {
      grounded = this.buildGroundedContext(activeContextType, activeContextId);
    }

    if (grounded.groundingMode === 'repository_evidence' && !grounded.hasEvidence) {
      const assistantMessage = this.chatRepo.addMessage({
        conversationId: conv.id,
        role: 'assistant',
        content:
          'No stored monitoring events, CI failure analyses, or commit reviews were found for the selected context. Run a workflow analysis or synchronize repositories first so Releascope AI can answer from verified evidence.',
        model: null,
        status: 'MISSING_EVIDENCE',
        metadata: {
          advisoryOnly: true,
          aiGenerated: true,
          groundingMode: 'repository_evidence',
          evidenceReferences: [],
          suggestedActions: [
            { label: 'Explore Workflows', route: '/app/explorer' },
            { label: 'Continuous Monitor', route: '/app/monitoring' }
          ],
          uncertainty: 'No matching repository evidence found.',
          coverage: grounded.coverage
        }
      });

      return {
        conversation: this.chatRepo.getConversationById(conv.id) || conv,
        userMessage,
        assistantMessage
      };
    }

    const recentHistory = this.chatRepo
      .listMessages(conv.id)
      .slice(-MAX_HISTORY_MESSAGES - 1, -1)
      .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 500)}`)
      .join('\n');

    const userPrompt = [
      grounded.contextText,
      attachmentContextLines.length > 0 ? `User Attachments:\n${attachmentContextLines.join('\n\n')}` : '',
      recentHistory ? `Recent Conversation:\n${recentHistory}` : '',
      `Current Engineer Question:\n${sanitizedUserContent}`
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await this.orchestrator.executeStructured({
      capability: 'repository-qa',
      systemPrompt:
        grounded.groundingMode === 'general' && attachmentContextLines.length === 0
          ? 'You are Releascope AI, a local software delivery & DevOps engineering assistant. Answer the general engineering question clearly using Markdown. Do not claim you inspected user repository files. Output valid JSON: { reply, evidenceReferences: [], uncertainty, suggestedActions: [{ label, route }] } where route is one of /app, /app/monitoring, /app/explorer, /app/history, /app/ai-intelligence, /app/methodology, /app/settings, /app/code-studio.'
          : 'You are Releascope AI, an evidence-grounded engineering assistant. Answer strictly from the retrieved repository/CI/analysis context and user-attached files or images provided. Never invent files, SHAs, or log lines. Explain release gates without claiming authority to override them. Output valid JSON: { reply, evidenceReferences: string[], uncertainty, suggestedActions: [{ label, route }] } where route is one of /app, /app/monitoring, /app/explorer, /app/history, /app/ai-intelligence, /app/methodology, /app/settings, /app/code-studio.',
      userPrompt,
      schema: AiChatOutputSchema,
      modelOverride: modelCapabilitiesService.getModelForCapability(
        imagePayloads.length > 0 ? 'visionAnalysis' : 'aiCommandCenter'
      ),
      images: imagePayloads.length > 0 ? imagePayloads : undefined,
      allowedEvidenceTokens: [...grounded.evidenceTokens, ...attachmentEvidenceTokens],
      referenceFields: ['evidenceReferences']
    });

    const safeActions = (result.data?.suggestedActions || []).filter((a) => ALLOWED_SUGGESTED_ROUTES.has(a.route));

    const assistantMessage = this.chatRepo.addMessage({
      conversationId: conv.id,
      role: 'assistant',
      content:
        result.status === 'COMPLETED' && result.data
          ? result.data.reply
          : `Local AI could not complete this request (${result.status}): ${result.error || 'Deterministic workflows remain available.'}`,
      model: result.model,
      status: result.status,
      metadata: {
        advisoryOnly: true,
        aiGenerated: true,
        groundingMode: grounded.groundingMode,
        evidenceReferences: result.data?.evidenceReferences || [],
        suggestedActions: safeActions,
        latencyMs: result.latencyMs,
        uncertainty: result.data?.uncertainty,
        error: result.error,
        coverage: grounded.coverage
      }
    });

    return {
      conversation: this.chatRepo.getConversationById(conv.id) || conv,
      userMessage,
      assistantMessage
    };
  }
}

export const aiChatService = new AiChatService();
