import React, { useState, useEffect, useCallback } from 'react';
import '../components/code-studio/code-studio.css';
import { fetchAiStatus } from '../config/api';
import { CodeStudioLayout } from '../components/code-studio/CodeStudioLayout';
import { RepositoryExplorer } from '../components/code-studio/RepositoryExplorer';
import { CodeEditorWorkspace } from '../components/code-studio/CodeEditorWorkspace';
import { AiAssistantPanel } from '../components/code-studio/AiAssistantPanel';
import { ChangeReviewDrawer } from '../components/code-studio/ChangeReviewDrawer';
import {
  fetchAccessibleRepositories,
  fetchRepositoryBranches,
  createOrOpenWorkspace,
  fetchWorkspaceTree,
  fetchFileContent,
  saveFileEdit,
  revertWorkspaceFile,
  fetchWorkspaceChanges,
  aiExplainCode,
  aiAnalyzeCode,
  aiGeneratePatch,
  fetchWorkspacePatches,
  reviewPatchProposal,
  runStaticValidation
} from '../services/codeStudioApi';
import type {
  CodeStudioRepository,
  CodeStudioBranch,
  CodeStudioTreeNode,
  CodeStudioWorkspace,
  CodeStudioOpenTab,
  CodeStudioFileChange,
  CodeStudioFinding,
  CodeStudioPatch,
  CodeStudioValidationReport
} from '../types/codeStudio';

export const CodeStudioPage: React.FC = () => {
  // 1. Repositories & Branches state
  const [repositories, setRepositories] = useState<CodeStudioRepository[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<CodeStudioRepository | null>(null);
  const [branches, setBranches] = useState<CodeStudioBranch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('main');

  // 2. Workspace & Tree state
  const [workspace, setWorkspace] = useState<CodeStudioWorkspace | null>(null);
  const [tree, setTree] = useState<CodeStudioTreeNode[]>([]);
  const [loadingTree, setLoadingTree] = useState<boolean>(false);

  // 3. Open Tabs & Active File
  const [openTabs, setOpenTabs] = useState<CodeStudioOpenTab[]>([]);
  const [activeTabPath, setActiveTabPath] = useState<string | null>(null);

  // 4. Local Working Copy Changes
  const [changes, setChanges] = useState<CodeStudioFileChange[]>([]);
  const [savingFile, setSavingFile] = useState<boolean>(false);

  // 5. AI Assistant & Analysis state
  const [activeModel, setActiveModel] = useState<string>('qwen3.5:9b');
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; content: string; timestamp: string; model?: string }>
  >([]);
  const [findings, setFindings] = useState<CodeStudioFinding[]>([]);

  // 6. Patches & Validation Drawer state
  const [patches, setPatches] = useState<CodeStudioPatch[]>([]);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [selectedDiffFile, setSelectedDiffFile] = useState<{
    path: string;
    original: string;
    modified: string;
  } | null>(null);
  const [validationReport, setValidationReport] = useState<{
    allPassed: boolean;
    validatedFilesCount: number;
    reports: CodeStudioValidationReport[];
  } | null>(null);
  const [validating, setValidating] = useState<boolean>(false);

  // Active tab reference
  const activeTab = openTabs.find((t) => t.path === activeTabPath) || null;

  // Load repositories and active AI model on mount
  useEffect(() => {
    let mounted = true;
    fetchAiStatus()
      .then((status) => {
        if (mounted && status?.modelName) {
          setActiveModel(status.modelName);
        }
      })
      .catch(() => {});
    fetchAccessibleRepositories()
      .then((repos) => {
        if (!mounted) return;
        setRepositories(repos);
        if (repos.length > 0) {
          setSelectedRepo(repos[0]);
          setSelectedBranch(repos[0].defaultBranch || 'main');
        }
      })
      .catch((err) => console.error('Failed to load repositories', err));

    return () => {
      mounted = false;
    };
  }, []);

  // Load branches when selected repository changes
  useEffect(() => {
    if (!selectedRepo) return;
    let mounted = true;

    fetchRepositoryBranches(selectedRepo.owner, selectedRepo.name)
      .then((bList) => {
        if (!mounted) return;
        setBranches(bList);
        if (bList.length > 0) {
          const defaultBranchExists = bList.some((b) => b.name === selectedRepo.defaultBranch);
          setSelectedBranch(defaultBranchExists ? selectedRepo.defaultBranch : bList[0].name);
        }
      })
      .catch((err) => console.error('Failed to load branches', err));

    return () => {
      mounted = false;
    };
  }, [selectedRepo]);

  // Load or create workspace when repo and branch are selected
  useEffect(() => {
    if (!selectedRepo || !selectedBranch) return;
    let mounted = true;
    setLoadingTree(true);

    createOrOpenWorkspace({
      repoId: selectedRepo.id,
      repoOwner: selectedRepo.owner,
      repoName: selectedRepo.name,
      branchName: selectedBranch
    })
      .then((ws) => {
        if (!mounted) return;
        setWorkspace(ws);

        // Fetch tree and changes in parallel
        Promise.all([fetchWorkspaceTree(ws.id), fetchWorkspaceChanges(ws.id), fetchWorkspacePatches(ws.id)])
          .then(([treeRes, changesRes, patchesRes]) => {
            if (!mounted) return;
            setTree(treeRes.tree || []);
            setChanges(changesRes || []);
            setPatches(patchesRes || []);
            setLoadingTree(false);
          })
          .catch((err) => {
            console.error('Failed to load workspace data', err);
            setLoadingTree(false);
          });
      })
      .catch((err) => {
        console.error('Failed to initialize workspace', err);
        setLoadingTree(false);
      });

    return () => {
      mounted = false;
    };
  }, [selectedRepo, selectedBranch]);

  // Open file in editor
  const handleOpenFile = useCallback(
    async (filePath: string) => {
      if (!workspace) return;

      // Check if already open
      const existing = openTabs.find((t) => t.path === filePath);
      if (existing) {
        setActiveTabPath(filePath);
        return;
      }

      try {
        const fileData = await fetchFileContent(workspace.id, filePath);
        const newTab: CodeStudioOpenTab = {
          path: filePath,
          name: filePath.split('/').pop() || filePath,
          language: filePath.split('.').pop() || 'plaintext',
          content: fileData.content,
          originalContent: fileData.content,
          isDirty: fileData.isModified,
          isReadOnly: false
        };

        setOpenTabs((prev) => [...prev, newTab]);
        setActiveTabPath(filePath);
      } catch (err: any) {
        console.error('Failed to open file', err);
      }
    },
    [workspace, openTabs]
  );

  // Close tab
  const handleCloseTab = useCallback(
    (filePath: string) => {
      setOpenTabs((prev) => {
        const next = prev.filter((t) => t.path !== filePath);
        if (activeTabPath === filePath) {
          const last = next[next.length - 1];
          setActiveTabPath(last ? last.path : null);
        }
        return next;
      });
    },
    [activeTabPath]
  );

  // Handle local text change in editor
  const handleChangeContent = useCallback((filePath: string, newContent: string) => {
    setOpenTabs((prev) =>
      prev.map((tab) => {
        if (tab.path === filePath) {
          return {
            ...tab,
            content: newContent,
            isDirty: true
          };
        }
        return tab;
      })
    );
  }, []);

  // Save local edits
  const handleSaveFile = useCallback(
    async (filePath: string) => {
      if (!workspace) return;
      const tab = openTabs.find((t) => t.path === filePath);
      if (!tab) return;

      setSavingFile(true);
      try {
        await saveFileEdit(workspace.id, filePath, tab.content);
        const updatedChanges = await fetchWorkspaceChanges(workspace.id);
        setChanges(updatedChanges);

        setOpenTabs((prev) =>
          prev.map((t) => (t.path === filePath ? { ...t, originalContent: tab.content, isDirty: false } : t))
        );
      } catch (err: any) {
        console.error('Failed to save file edit', err);
      } finally {
        setSavingFile(false);
      }
    },
    [workspace, openTabs]
  );

  // Revert file
  const handleRevertFile = useCallback(
    async (filePath: string) => {
      if (!workspace) return;
      try {
        await revertWorkspaceFile(workspace.id, filePath);
        const updatedChanges = await fetchWorkspaceChanges(workspace.id);
        setChanges(updatedChanges);

        // Reload fresh baseline content
        const fileData = await fetchFileContent(workspace.id, filePath, false);
        setOpenTabs((prev) =>
          prev.map((t) =>
            t.path === filePath
              ? {
                  ...t,
                  content: fileData.content,
                  originalContent: fileData.content,
                  isDirty: false
                }
              : t
          )
        );
      } catch (err: any) {
        console.error('Failed to revert file', err);
      }
    },
    [workspace]
  );

  // Toggle read-only
  const handleToggleReadOnly = useCallback((filePath: string) => {
    setOpenTabs((prev) =>
      prev.map((t) => (t.path === filePath ? { ...t, isReadOnly: !t.isReadOnly } : t))
    );
  }, []);

  // AI Explain Code
  const handleExplainCode = useCallback(
    async (instruction?: string) => {
      if (!workspace || !activeTab) return;
      setLoadingAi(true);

      const userText = instruction || `Explain ${activeTab.name}`;
      setChatMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}`,
          role: 'user',
          content: userText,
          timestamp: new Date().toLocaleTimeString()
        }
      ]);

      try {
        const res = await aiExplainCode(workspace.id, {
          path: activeTab.path,
          code: activeTab.content,
          instruction
        });

        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: res.answer,
            timestamp: new Date().toLocaleTimeString(),
            contextPath: activeTab.path,
            model: res.model || activeModel
          }
        ]);
      } catch (err: any) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: `Error: ${err.message || 'AI request failed'}`,
            timestamp: new Date().toLocaleTimeString()
          }
        ]);
      } finally {
        setLoadingAi(false);
      }
    },
    [workspace, activeTab]
  );

  // AI Analyze Code
  const handleAnalyzeCode = useCallback(
    async (scope: string) => {
      if (!workspace || !activeTab) return;
      setLoadingAi(true);

      try {
        const res = await aiAnalyzeCode(workspace.id, {
          path: activeTab.path,
          code: activeTab.content,
          scope
        });

        setFindings(res.findings);
        setDrawerOpen(true);

        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: `Analysis completed for ${activeTab.name}. Identified ${res.findings.length} findings. Details loaded into bottom drawer.`,
            timestamp: new Date().toLocaleTimeString()
          }
        ]);
      } catch (err: any) {
        console.error('Analysis failed', err);
        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: `Analysis Error: ${err.message || 'Failed to complete analysis'}`,
            timestamp: new Date().toLocaleTimeString()
          }
        ]);
      } finally {
        setLoadingAi(false);
      }
    },
    [workspace, activeTab]
  );

  // AI Generate Patch
  const handleGeneratePatch = useCallback(
    async (prompt: string, operation: string) => {
      if (!workspace || !activeTab) return;
      setLoadingAi(true);

      try {
        const res = await aiGeneratePatch(workspace.id, {
          path: activeTab.path,
          code: activeTab.content,
          prompt,
          operation
        });

        const patchList = await fetchWorkspacePatches(workspace.id);
        setPatches(patchList);
        setSelectedDiffFile({
          path: activeTab.path,
          original: activeTab.content,
          modified: res.patch.files[0]?.modifiedContent || activeTab.content
        });
        setDrawerOpen(true);

        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: `Generated patch proposal for ${activeTab.name}: "${res.patch.summary}". Opened in Diff Review drawer.`,
            timestamp: new Date().toLocaleTimeString()
          }
        ]);
      } catch (err: any) {
        console.error('Patch generation failed', err);
        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: `Patch Generation Error: ${err.message || 'Failed to generate patch proposal'}`,
            timestamp: new Date().toLocaleTimeString()
          }
        ]);
      } finally {
        setLoadingAi(false);
      }
    },
    [workspace, activeTab]
  );

  // Accept Patch
  const handleAcceptPatch = useCallback(
    async (patchId: string) => {
      if (!workspace) return;
      try {
        const res = await reviewPatchProposal(workspace.id, patchId, 'ACCEPT');
        const updatedPatches = await fetchWorkspacePatches(workspace.id);
        setPatches(updatedPatches);

        const updatedChanges = await fetchWorkspaceChanges(workspace.id);
        setChanges(updatedChanges);

        if (res.targetFile) {
          const fresh = await fetchFileContent(workspace.id, res.targetFile);
          setOpenTabs((prev) =>
            prev.map((t) => (t.path === res.targetFile ? { ...t, content: fresh.content, isDirty: true } : t))
          );
        }
      } catch (err: any) {
        console.error('Failed to accept patch', err);
      }
    },
    [workspace]
  );

  // Reject Patch
  const handleRejectPatch = useCallback(
    async (patchId: string) => {
      if (!workspace) return;
      try {
        await reviewPatchProposal(workspace.id, patchId, 'REJECT');
        const updatedPatches = await fetchWorkspacePatches(workspace.id);
        setPatches(updatedPatches);
      } catch (err: any) {
        console.error('Failed to reject patch', err);
      }
    },
    [workspace]
  );

  // Run Static Validation
  const handleRunValidation = useCallback(async () => {
    if (!workspace) return;
    setValidating(true);
    try {
      const report = await runStaticValidation(workspace.id);
      setValidationReport(report);
      setDrawerOpen(true);
    } catch (err: any) {
      console.error('Validation failed', err);
    } finally {
      setValidating(false);
    }
  }, [workspace]);

  // Select file for diff viewer
  const handleSelectDiffFile = useCallback(
    async (filePath: string) => {
      if (!workspace) return;
      try {
        const change = changes.find((c) => c.file_path === filePath);
        const baseline = await fetchFileContent(workspace.id, filePath, false);
        setSelectedDiffFile({
          path: filePath,
          original: baseline.content,
          modified: change?.working_content || baseline.content
        });
      } catch (err: any) {
        console.error('Failed to load diff content', err);
      }
    },
    [workspace, changes]
  );

  return (
    <CodeStudioLayout
      workspace={workspace}
      changeCount={changes.length}
      activeModel={activeModel}
      explorerPanel={
        <RepositoryExplorer
          repositories={repositories}
          selectedRepo={selectedRepo}
          onSelectRepo={setSelectedRepo}
          branches={branches}
          selectedBranch={selectedBranch}
          onSelectBranch={setSelectedBranch}
          tree={tree}
          loadingTree={loadingTree}
          onOpenFile={handleOpenFile}
          activeFilePath={activeTabPath}
          changes={changes}
          onRefresh={() => {
            if (workspace) {
              setLoadingTree(true);
              fetchWorkspaceTree(workspace.id)
                .then((res) => {
                  setTree(res.tree || []);
                  setLoadingTree(false);
                })
                .catch(() => setLoadingTree(false));
            }
          }}
        />
      }
      editorPanel={
        <CodeEditorWorkspace
          tabs={openTabs}
          activeTab={activeTab}
          onSelectTab={setActiveTabPath}
          onCloseTab={handleCloseTab}
          onChangeContent={handleChangeContent}
          onSaveFile={handleSaveFile}
          onRevertFile={handleRevertFile}
          onToggleReadOnly={handleToggleReadOnly}
          saving={savingFile}
        />
      }
      assistantPanel={
        <AiAssistantPanel
          activeTab={activeTab}
          activeModel={activeModel}
          onExplainCode={handleExplainCode}
          onAnalyzeCode={handleAnalyzeCode}
          onGeneratePatch={handleGeneratePatch}
          loadingAi={loadingAi}
          messages={chatMessages}
          onSendMessage={handleExplainCode}
        />
      }
      drawerPanel={
        <ChangeReviewDrawer
          findings={findings}
          changes={changes}
          patches={patches}
          validationReport={validationReport}
          selectedDiffFile={selectedDiffFile}
          onSelectDiffFile={handleSelectDiffFile}
          onRevertFile={handleRevertFile}
          onAcceptPatch={handleAcceptPatch}
          onRejectPatch={handleRejectPatch}
          onRunValidation={handleRunValidation}
          validating={validating}
          isOpen={drawerOpen}
          onToggleOpen={() => setDrawerOpen(!drawerOpen)}
        />
      }
    />
  );
};

