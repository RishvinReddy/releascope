import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Router } from '../../router/Router';
import { AiCommandCenterPage } from './AiCommandCenterPage';
import * as api from '../../config/api';

describe('AiCommandCenterPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    window.history.pushState({}, '', '/app/ai-chat');

    vi.spyOn(api, 'fetchAiChatRuntime').mockResolvedValue({
      daemonAvailable: true,
      modelName: 'qwen3.5:9b',
      modelAvailable: true,
      availableModels: ['qwen3.5:9b'],
      lastSuccessfulInferenceAt: null,
      lastFailureAt: null,
      lastFailureMessage: null,
      lastLatencyMs: 110,
      timeoutCount: 0,
      totalRequests: 1,
      queue: { pendingJobs: 0, runningJobs: 0, completedJobs: 1, failedJobs: 0 }
    });
    vi.spyOn(api, 'fetchAiChatContextOptions').mockResolvedValue({
      repositories: [{ fullName: 'build-bros/winter-relief-dispatch', defaultBranch: 'main' }],
      analyses: [],
      commits: []
    });
    vi.spyOn(api, 'fetchAiChatConversations').mockResolvedValue({ conversations: [] });
    vi.spyOn(api, 'fetchAiWorkspaces').mockResolvedValue({ workspaces: [] });
    vi.spyOn(api, 'fetchGitHubWorkspaceInventory').mockResolvedValue({
      connected: true,
      authenticatedUser: 'RishvinReddy',
      tokenType: 'fine-grained-pat',
      source: 'github_live',
      page: 1,
      perPage: 20,
      totalCount: 1,
      hasNextPage: false,
      repositories: [
        {
          id: 1,
          name: 'winter-relief-dispatch',
          fullName: 'build-bros/winter-relief-dispatch',
          owner: 'build-bros',
          private: false,
          visibility: 'public',
          description: 'Winter relief alert service',
          defaultBranch: 'main',
          htmlUrl: 'https://github.com/build-bros/winter-relief-dispatch',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-20T00:00:00Z',
          pushedAt: '2026-12-20T00:00:00Z',
          accountPermissions: { admin: false, push: false, pull: true },
          tokenEffectiveAccess: { readOnly: true, canReadActions: true },
          fork: false,
          archived: false,
          disabled: false,
          openIssuesCount: 0,
          stargazersCount: 0
        }
      ],
      capabilities: [
        {
          id: 'repository_metadata',
          label: 'Repository Metadata',
          requiredPermission: 'Metadata: Read',
          status: 'AVAILABLE',
          detail: 'Authenticated as RishvinReddy'
        }
      ],
      rateLimit: { remaining: 4900, limit: 5000, reset: 1797750000 }
    });
  });

  it('renders editorial empty state, handles Shift+Enter vs Enter, and displays grounded response with code copy & actions', async () => {
    vi.spyOn(api, 'createAiChatConversation').mockResolvedValue({
      conversation: {
        id: 'conv_1',
        title: 'Why did CI fail?',
        contextType: 'general',
        contextId: null,
        contextLabel: 'General Engineering',
        createdAt: '2026-12-20T06:00:00.000Z',
        updatedAt: '2026-12-20T06:00:00.000Z'
      }
    });
    const sendSpy = vi.spyOn(api, 'sendAiChatMessage').mockResolvedValue({
      conversation: {
        id: 'conv_1',
        title: 'Why did CI fail?',
        contextType: 'general',
        contextId: null,
        contextLabel: 'General Engineering',
        createdAt: '2026-12-20T06:00:00.000Z',
        updatedAt: '2026-12-20T06:00:01.000Z'
      },
      userMessage: {
        id: 'msg_u1',
        conversationId: 'conv_1',
        role: 'user',
        content: 'Why did CI fail?',
        model: null,
        status: 'COMPLETED',
        metadata: null,
        createdAt: '2026-12-20T06:00:00.000Z'
      },
      assistantMessage: {
        id: 'msg_a1',
        conversationId: 'conv_1',
        role: 'assistant',
        content: 'Check the threshold:\n```ts\nif (temperature <= 0) return "CRITICAL_ALERT";\n```',
        model: 'qwen3.5:9b',
        status: 'COMPLETED',
        metadata: {
          advisoryOnly: true,
          aiGenerated: true,
          groundingMode: 'repository_evidence',
          evidenceReferences: ['threshold.ts:18'],
          suggestedActions: [{ label: 'Open Explorer', route: '/app/explorer' }],
          latencyMs: 110
        },
        createdAt: '2026-12-20T06:00:01.000Z'
      }
    });

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <Router>
        <AiCommandCenterPage />
      </Router>
    );

    expect(await screen.findByText(/Engineering intelligence, in conversation\./i)).toBeInTheDocument();
    expect(await screen.findByText('Ollama Online')).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Ask Releascope AI/i);
    fireEvent.change(textarea, { target: { value: 'Why did CI fail?' } });

    // Shift+Enter should NOT send
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
    expect(sendSpy).not.toHaveBeenCalled();

    // Enter SHOULD send
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/AI-GENERATED ADVISORY/i)).toBeInTheDocument();
      expect(screen.getByText('Repository Evidence')).toBeInTheDocument();
      expect(screen.getByText('threshold.ts:18')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Copy code/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('if (temperature <= 0) return "CRITICAL_ALERT";\n');
    });

    fireEvent.click(screen.getByRole('button', { name: /Open Explorer/i }));
    expect(window.location.pathname).toBe('/app/explorer');
  });
});
