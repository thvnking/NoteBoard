import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from '@xyflow/react';
import {
  FolderPlus,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { CanvasEditor } from './components/CanvasEditor';
import { NotebookViewer } from './components/NotebookViewer';
import { BottomContextDock } from './components/layout/BottomContextDock';
import { FolderSidebar } from './components/layout/FolderSidebar';
import { RightSystemRail } from './components/layout/RightSystemRail';
import {
  SAMPLE_DIAGRAM_EDGES,
  SAMPLE_DIAGRAM_NODES,
  SAMPLE_DIAGRAM_TITLE,
} from './data/sampleDiagram';
import {
  createDefaultWorkspace,
  createProjectInWorkspace,
  deleteProjectFromWorkspace,
  getWorkspaceConfig,
  isTauriRuntime,
  listWorkspaceProjects,
  loadProjectFromWorkspace,
  openWorkspaceInFileExplorer,
  pickWorkspaceDirectory,
  renameProjectInWorkspace,
  saveProjectToWorkspace,
  saveWorkspaceConfig,
} from './services/fileStorageService';
import {
  STICKY_COLOR_CONFIG,
  type CanvasEdge,
  type CanvasExportPayload,
  type CanvasNode,
  type ProjectFileEntry,
  type SaveStatus,
  type StickyColor,
  type ThemeMode,
  type ViewMode,
} from './types/canvas';
import { compileGraphToNotebook } from './utils/graphToNotebook';

const THEME_KEY = 'ideaflow_engine_theme_v1';
const VIEW_KEY = 'ideaflow_engine_view_v2';

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function readInitialViewMode(): ViewMode {
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    if (saved === 'notebook') return 'notebook';
  } catch {
    // ignore
  }
  return 'canvas';
}

function EngineWorkspace() {
  const isTauri = useMemo(() => isTauriRuntime(), []);

  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<CanvasEdge>([]);
  const [projectTitle, setProjectTitle] = useState<string>(SAMPLE_DIAGRAM_TITLE);
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [viewMode, setViewMode] = useState<ViewMode>(readInitialViewMode);
  const [interactionMode, setInteractionMode] = useState<'pan' | 'select'>('pan');

  // Notebook UI states controlled from BottomContextDock
  const [showToc, setShowToc] = useState<boolean>(false);
  const [allCollapsed, setAllCollapsed] = useState<boolean>(false);

  const [workspacePath, setWorkspacePath] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectFileEntry[]>([]);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [needsWorkspaceSetup, setNeedsWorkspaceSetup] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [storageError, setStorageError] = useState<string | null>(null);

  const skipNextAutoSaveRef = useRef<boolean>(true);
  const importInputRef = useRef<HTMLInputElement>(null);
  const { fitView, screenToFlowPosition } = useReactFlow<CanvasNode, CanvasEdge>();

  // Pure algorithmic compilation (real-time)
  const compiledNotebook = useMemo(
    () => compileGraphToNotebook(nodes, edges, projectTitle),
    [nodes, edges, projectTitle]
  );

  // Sync light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, viewMode);
    } catch {
      // ignore
    }
  }, [viewMode]);

  const hydrateWorkspace = useCallback(
    async (wsPath: string, preferredFileName?: string) => {
      setStorageError(null);
      let fileList = await listWorkspaceProjects(wsPath);

      if (fileList.length === 0) {
        const sampleAst = compileGraphToNotebook(
          SAMPLE_DIAGRAM_NODES,
          SAMPLE_DIAGRAM_EDGES,
          SAMPLE_DIAGRAM_TITLE
        );
        const created = await createProjectInWorkspace(
          wsPath,
          SAMPLE_DIAGRAM_TITLE,
          SAMPLE_DIAGRAM_NODES,
          SAMPLE_DIAGRAM_EDGES,
          sampleAst.markdown
        );
        fileList = [created];
      }

      setProjects(fileList);

      const targetFile =
        (preferredFileName &&
          fileList.find((p) => p.fileName === preferredFileName)?.fileName) ||
        fileList[0].fileName;

      const loaded = await loadProjectFromWorkspace(wsPath, targetFile);
      skipNextAutoSaveRef.current = true;
      setActiveFileName(targetFile);
      setProjectTitle(loaded.projectTitle);
      setNodes(loaded.nodes);
      setEdges(loaded.edges);
      setSaveStatus('saved');

      await saveWorkspaceConfig({
        workspacePath: wsPath,
        lastProjectFileName: targetFile,
        updatedAt: new Date().toISOString(),
      });

      window.setTimeout(() => {
        fitView({ padding: 0.16, duration: 260 });
      }, 80);
    },
    [fitView, setEdges, setNodes]
  );

  // Initial mount: read config.json from AppConfigDir (or browser fallback)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await getWorkspaceConfig();
        if (cancelled) return;

        if (!cfg?.workspacePath) {
          if (isTauriRuntime()) {
            setNeedsWorkspaceSetup(true);
            setIsInitializing(false);
            return;
          }
          const defaultCfg = await createDefaultWorkspace();
          if (cancelled) return;
          setWorkspacePath(defaultCfg.workspacePath);
          await hydrateWorkspace(defaultCfg.workspacePath);
        } else {
          setWorkspacePath(cfg.workspacePath);
          await hydrateWorkspace(cfg.workspacePath, cfg.lastProjectFileName);
        }
      } catch (err: unknown) {
        setStorageError(
          err instanceof Error
            ? err.message
            : 'Không thể khởi tạo thư mục làm việc.'
        );
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrateWorkspace]);

  // Auto-save with 1000ms debounce (.ideaflow.json + .md)
  useEffect(() => {
    if (!workspacePath || !activeFileName || isInitializing || needsWorkspaceSetup) {
      return;
    }

    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }

    setSaveStatus('saving');
    const timer = window.setTimeout(async () => {
      try {
        await saveProjectToWorkspace(
          workspacePath,
          activeFileName,
          projectTitle,
          nodes,
          edges,
          compiledNotebook.markdown
        );

        setProjects((prev) =>
          prev.map((p) =>
            p.fileName === activeFileName
              ? {
                  ...p,
                  title: projectTitle,
                  updatedAt: new Date().toISOString(),
                  nodeCount: nodes.length,
                  edgeCount: edges.length,
                }
              : p
          )
        );
        setSaveStatus('saved');
        setStorageError(null);
      } catch (err: unknown) {
        setSaveStatus('error');
        setStorageError(
          err instanceof Error
            ? err.message
            : 'Lỗi khi lưu tệp xuống ổ cứng.'
        );
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    activeFileName,
    compiledNotebook.markdown,
    edges,
    isInitializing,
    needsWorkspaceSetup,
    nodes,
    projectTitle,
    workspacePath,
  ]);

  const handleUseDefaultWorkspace = useCallback(async () => {
    setIsInitializing(true);
    setStorageError(null);
    try {
      const cfg = await createDefaultWorkspace();
      setWorkspacePath(cfg.workspacePath);
      setNeedsWorkspaceSetup(false);
      await hydrateWorkspace(cfg.workspacePath);
    } catch (err: unknown) {
      setStorageError(
        err instanceof Error ? err.message : 'Không thể tạo thư mục mặc định.'
      );
    } finally {
      setIsInitializing(false);
    }
  }, [hydrateWorkspace]);

  const handlePickWorkspace = useCallback(async () => {
    setStorageError(null);
    if (!isTauri) {
      setStorageError(
        'Hộp thoại chọn thư mục ổ cứng hoạt động khi chạy ứng dụng Desktop Tauri.'
      );
      return;
    }
    try {
      const cfg = await pickWorkspaceDirectory();
      if (!cfg) return;
      setIsInitializing(true);
      setWorkspacePath(cfg.workspacePath);
      setNeedsWorkspaceSetup(false);
      await hydrateWorkspace(cfg.workspacePath);
    } catch (err: unknown) {
      setStorageError(
        err instanceof Error ? err.message : 'Không thể mở thư mục đã chọn.'
      );
    } finally {
      setIsInitializing(false);
    }
  }, [hydrateWorkspace, isTauri]);

  const handleSelectProject = useCallback(
    async (fileName: string) => {
      if (!workspacePath || fileName === activeFileName) return;
      try {
        const loaded = await loadProjectFromWorkspace(workspacePath, fileName);
        skipNextAutoSaveRef.current = true;
        setActiveFileName(fileName);
        setProjectTitle(loaded.projectTitle);
        setNodes(loaded.nodes);
        setEdges(loaded.edges);
        setSaveStatus('saved');
        await saveWorkspaceConfig({
          workspacePath,
          lastProjectFileName: fileName,
          updatedAt: new Date().toISOString(),
        });
        window.setTimeout(() => {
          fitView({ padding: 0.16, duration: 240 });
        }, 60);
      } catch (err: unknown) {
        setStorageError(
          err instanceof Error ? err.message : 'Không thể mở tệp dự án.'
        );
      }
    },
    [activeFileName, fitView, setEdges, setNodes, workspacePath]
  );

  const handleCreateProject = useCallback(
    async (title: string) => {
      if (!workspacePath) return;
      try {
        const emptyAst = compileGraphToNotebook([], [], title);
        const created = await createProjectInWorkspace(
          workspacePath,
          title,
          [],
          [],
          emptyAst.markdown
        );
        skipNextAutoSaveRef.current = true;
        setProjects((prev) => [created, ...prev]);
        setActiveFileName(created.fileName);
        setProjectTitle(created.title);
        setNodes([]);
        setEdges([]);
        setSaveStatus('saved');
        await saveWorkspaceConfig({
          workspacePath,
          lastProjectFileName: created.fileName,
          updatedAt: new Date().toISOString(),
        });
      } catch (err: unknown) {
        setStorageError(
          err instanceof Error ? err.message : 'Không thể tạo bảng vẽ mới.'
        );
      }
    },
    [setEdges, setNodes, workspacePath]
  );

  const handleRenameProject = useCallback(
    async (oldFileName: string, newTitle: string) => {
      if (!workspacePath) return;
      try {
        const isCurrent = oldFileName === activeFileName;
        const targetData = isCurrent
          ? { nodes, edges }
          : await loadProjectFromWorkspace(workspacePath, oldFileName);
        const ast = compileGraphToNotebook(
          targetData.nodes,
          targetData.edges,
          newTitle
        );

        const updatedEntry = await renameProjectInWorkspace(
          workspacePath,
          oldFileName,
          newTitle,
          targetData.nodes,
          targetData.edges,
          ast.markdown
        );

        setProjects((prev) =>
          prev.map((p) => (p.fileName === oldFileName ? updatedEntry : p))
        );

        if (isCurrent) {
          skipNextAutoSaveRef.current = true;
          setActiveFileName(updatedEntry.fileName);
          setProjectTitle(updatedEntry.title);
          await saveWorkspaceConfig({
            workspacePath,
            lastProjectFileName: updatedEntry.fileName,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err: unknown) {
        setStorageError(
          err instanceof Error ? err.message : 'Không thể đổi tên tệp dự án.'
        );
      }
    },
    [activeFileName, edges, nodes, workspacePath]
  );

  const handleDeleteProject = useCallback(
    async (fileName: string) => {
      if (!workspacePath) return;
      try {
        await deleteProjectFromWorkspace(workspacePath, fileName);
        const remaining = projects.filter((p) => p.fileName !== fileName);
        setProjects(remaining);

        if (fileName === activeFileName) {
          if (remaining.length > 0) {
            await handleSelectProject(remaining[0].fileName);
          } else {
            await handleCreateProject('Bảng vẽ mới');
          }
        }
      } catch (err: unknown) {
        setStorageError(
          err instanceof Error ? err.message : 'Không thể xóa tệp dự án.'
        );
      }
    },
    [activeFileName, handleCreateProject, handleSelectProject, projects, workspacePath]
  );

  /* ==========================================================================
     CANVAS NODE CREATION HELPERS (INVOKED FROM BOTTOM CONTEXT DOCK)
     ========================================================================== */
  const getStageCenterPosition = useCallback(
    (offsetIndex = 0) => {
      const flowCenter = screenToFlowPosition({
        x: window.innerWidth * 0.54 + (offsetIndex % 4) * 28,
        y: window.innerHeight * 0.48 + (offsetIndex % 4) * 24,
      });
      return {
        x: Math.round(flowCenter.x - 140),
        y: Math.round(flowCenter.y - 70),
      };
    },
    [screenToFlowPosition]
  );

  const handleAddHeading = useCallback(() => {
    const pos = getStageCenterPosition(nodes.length);
    const newNode: CanvasNode = {
      id: `heading-${Date.now()}`,
      type: 'headingNode',
      position: pos,
      data: {
        title: 'Chương mới',
        subtitle: '',
        level: 'h1',
      },
    };
    setNodes((prev) => [...prev, newNode]);
  }, [getStageCenterPosition, nodes.length, setNodes]);

  const handleAddText = useCallback(() => {
    const pos = getStageCenterPosition(nodes.length);
    const newNode: CanvasNode = {
      id: `text-${Date.now()}`,
      type: 'textBlock',
      position: pos,
      data: {
        title: 'Luận điểm chi tiết',
        content: 'Nhấp đúp chuột để nhập nội dung phân tích.',
      },
    };
    setNodes((prev) => [...prev, newNode]);
  }, [getStageCenterPosition, nodes.length, setNodes]);

  const handleAddSticky = useCallback(
    (color: StickyColor) => {
      const pos = getStageCenterPosition(nodes.length);
      const colorInfo = STICKY_COLOR_CONFIG[color];
      const newNode: CanvasNode = {
        id: `sticky-${Date.now()}`,
        type: 'stickyNote',
        position: pos,
        data: {
          color,
          content: `${colorInfo.label}: Nhấp đúp để nhập nội dung...`,
        },
      };
      setNodes((prev) => [...prev, newNode]);
    },
    [getStageCenterPosition, nodes.length, setNodes]
  );

  const handleAddImage = useCallback(() => {
    const pos = getStageCenterPosition(nodes.length);
    const newNode: CanvasNode = {
      id: `image-${Date.now()}`,
      type: 'imageCard',
      position: pos,
      data: {
        imageUrl: '',
        caption: 'Chú thích hình ảnh minh họa',
      },
    };
    setNodes((prev) => [...prev, newNode]);
  }, [getStageCenterPosition, nodes.length, setNodes]);

  const handleAddGroup = useCallback(() => {
    const pos = getStageCenterPosition(nodes.length);
    const newNode: CanvasNode = {
      id: `group-${Date.now()}`,
      type: 'groupFrame',
      position: { x: pos.x - 100, y: pos.y - 80 },
      zIndex: -1,
      style: { width: 560, height: 360 },
      data: {
        title: 'Nhóm chuyên đề mới',
        description: 'Kéo các khối vào trong khung này để gom chung một chương.',
      },
    };
    setNodes((prev) => [newNode, ...prev]);
  }, [getStageCenterPosition, nodes.length, setNodes]);

  /* ==========================================================================
     IMPORT / EXPORT / SAMPLE / FOCUS HANDLERS
     ========================================================================== */
  const handleLoadSample = useCallback(() => {
    setNodes(SAMPLE_DIAGRAM_NODES);
    setEdges(SAMPLE_DIAGRAM_EDGES);
    setProjectTitle(SAMPLE_DIAGRAM_TITLE);
    window.setTimeout(() => {
      fitView({ padding: 0.16, duration: 280 });
    }, 60);
  }, [fitView, setEdges, setNodes]);

  const handleExportMarkdown = useCallback(() => {
    const blob = new Blob([compiledNotebook.markdown], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug =
      compiledNotebook.projectTitle
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-') || 'ideaflow-notebook';
    a.href = url;
    a.download = `${slug}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [compiledNotebook.markdown, compiledNotebook.projectTitle]);

  const handleExportJson = useCallback(() => {
    const payload: CanvasExportPayload = {
      schemaVersion: '1.0',
      projectTitle: compiledNotebook.projectTitle,
      exportedAt: new Date().toISOString(),
      nodes,
      edges,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ideaflow-diagram-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [compiledNotebook.projectTitle, edges, nodes]);

  const handleImportJsonChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<CanvasExportPayload>;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          throw new Error('Tệp JSON thiếu trường nodes hoặc edges hợp lệ.');
        }
        setNodes(parsed.nodes);
        setEdges(parsed.edges);
        if (parsed.projectTitle) {
          setProjectTitle(parsed.projectTitle);
        }
        setStorageError(null);
        window.setTimeout(() => {
          fitView({ padding: 0.16, duration: 280 });
        }, 60);
      } catch (err: unknown) {
        setStorageError(
          err instanceof Error ? err.message : 'Không thể đọc tệp JSON này.'
        );
      } finally {
        e.target.value = '';
      }
    },
    [fitView, setEdges, setNodes]
  );

  const handleFocusNodeOnCanvas = useCallback(
    (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;
      setViewMode('canvas');
      setNodes((prev) =>
        prev.map((n) => ({ ...n, selected: n.id === nodeId }))
      );
      window.setTimeout(() => {
        fitView({ nodes: [{ id: nodeId }], duration: 320, padding: 0.55 });
      }, 90);
    },
    [fitView, nodes, setNodes]
  );

  const saveDotColor =
    saveStatus === 'saving'
      ? 'bg-amber-400 animate-pulse'
      : saveStatus === 'error'
        ? 'bg-rose-500'
        : 'bg-emerald-500';

  const saveDotTitle =
    saveStatus === 'saving'
      ? 'Đang lưu...'
      : saveStatus === 'error'
        ? 'Lỗi lưu tệp'
        : isTauri
          ? 'Đã lưu vào ổ cứng'
          : 'Đã lưu cục bộ';

  return (
    <div className="spatial-backdrop h-screen w-screen overflow-hidden p-3 flex items-stretch text-slate-900 dark:text-slate-100 relative">
      {/* Hidden JSON importer triggered from RightSystemRail Settings popover */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJsonChange}
        className="hidden"
      />

      {/* ZONE 1: Left Collapsible Glass Sidebar */}
      <FolderSidebar
        isOpen={sidebarOpen}
        workspacePath={workspacePath}
        isTauri={isTauri}
        projects={projects}
        activeFileName={activeFileName}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
        onChangeWorkspace={handlePickWorkspace}
        onOpenExplorer={() =>
          workspacePath && openWorkspaceInFileExplorer(workspacePath)
        }
      />

      {/* ZONE 2: Center Main Glass Stage */}
      <main className="print-notebook-root flex-1 min-w-0 h-full rounded-2xl glass-panel relative overflow-hidden flex flex-col">
        {/* Minimalist Floating Top Bar */}
        <header
          data-tauri-drag-region
          className="no-print pointer-events-none absolute top-3.5 inset-x-4 z-30 flex items-center justify-between gap-3"
        >
          {/* Left Corner: Circular Sidebar Toggle + Inline-Editable Project Title + Save Status Dot */}
          <div className="pointer-events-auto flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Thu gọn thanh thư mục' : 'Mở thanh thư mục'}
              title={sidebarOpen ? 'Thu gọn thanh thư mục' : 'Mở thanh thư mục'}
              className="w-9 h-9 rounded-full glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200 hover:scale-105 transition-transform shrink-0"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4 stroke-[1.75]" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 stroke-[1.75]" />
              )}
            </button>

            <div className="glass-pill rounded-full px-3.5 py-1.5 flex items-center gap-2.5 min-w-0 max-w-[260px] sm:max-w-[340px]">
              {isEditingTitle ? (
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  onBlur={() => setIsEditingTitle(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') {
                      setIsEditingTitle(false);
                    }
                  }}
                  autoFocus
                  aria-label="Đổi tên dự án hiện tại"
                  className="min-w-[120px] bg-transparent text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  title="Bấm để đổi tên dự án"
                  className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors text-left"
                >
                  {projectTitle || 'Chưa đặt tên'}
                </button>
              )}

              <span
                title={saveDotTitle}
                aria-label={saveDotTitle}
                className={`w-2 h-2 rounded-full shrink-0 transition-colors ${saveDotColor}`}
              />
            </div>
          </div>

          {/* Right Corner: Segmented Pill Switch (Canvas | Notebook) */}
          <div
            role="tablist"
            aria-label="Chuyển chế độ không gian"
            className="pointer-events-auto relative glass-pill rounded-full p-1 inline-grid grid-cols-2 items-center w-[192px] shrink-0"
          >
            {/* Sliding Glass Elevation Indicator */}
            <div
              aria-hidden="true"
              style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
              className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white/95 dark:bg-white/15 shadow-sm transition-transform duration-300 ${
                viewMode === 'notebook' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'canvas'}
              onClick={() => setViewMode('canvas')}
              className={`relative z-10 py-1 text-xs font-semibold rounded-full transition-colors ${
                viewMode === 'canvas'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Canvas
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'notebook'}
              onClick={() => setViewMode('notebook')}
              className={`relative z-10 py-1 text-xs font-semibold rounded-full transition-colors ${
                viewMode === 'notebook'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Notebook
            </button>
          </div>
        </header>

        {/* Non-intrusive Frosted Storage Error Toast */}
        {storageError && (
          <div className="no-print absolute top-16 left-1/2 -translate-x-1/2 z-40 glass-pill rounded-full px-4 py-1.5 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2.5 max-w-md">
            <span className="truncate">{storageError}</span>
            <button
              type="button"
              onClick={() => setStorageError(null)}
              className="p-0.5 rounded-full hover:bg-rose-500/15"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Dynamic Full-Stage Viewport */}
        <div className="flex-1 min-h-0 w-full relative">
          {viewMode === 'canvas' ? (
            <CanvasEditor
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              setNodes={setNodes}
              setEdges={setEdges}
              theme={theme}
              interactionMode={interactionMode}
              workspacePath={workspacePath}
              onLoadSample={handleLoadSample}
              onAddFirstHeading={handleAddHeading}
            />
          ) : (
            <NotebookViewer
              notebook={compiledNotebook}
              workspacePath={workspacePath}
              showToc={showToc}
              onCloseToc={() => setShowToc(false)}
              allCollapsed={allCollapsed}
              onSelectNode={handleFocusNodeOnCanvas}
            />
          )}
        </div>

        {/* ZONE 3: Dynamic Bottom Floating Pill Dock */}
        <BottomContextDock
          activeView={viewMode}
          interactionMode={interactionMode}
          onToggleInteractionMode={() =>
            setInteractionMode((prev) => (prev === 'pan' ? 'select' : 'pan'))
          }
          onAddHeading={handleAddHeading}
          onAddText={handleAddText}
          onAddSticky={handleAddSticky}
          onAddImage={handleAddImage}
          onAddGroup={handleAddGroup}
          showToc={showToc}
          onToggleToc={() => setShowToc((prev) => !prev)}
          allCollapsed={allCollapsed}
          onToggleCollapseAll={() => setAllCollapsed((prev) => !prev)}
          onExportMarkdown={handleExportMarkdown}
          onPrintPdf={() => window.print()}
        />

        {/* First-Launch Desktop Workspace Setup Modal (Tauri Only) */}
        {needsWorkspaceSetup && (
          <div className="no-print absolute inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-2xl glass-panel p-6 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <FolderPlus className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Chọn thư mục lưu trữ trên máy tính
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Mọi bảng vẽ (<code className="font-mono-tabular">.ideaflow.json</code>), tài liệu Notebook (<code className="font-mono-tabular">.md</code>) và hình ảnh (<code className="font-mono-tabular">assets/</code>) sẽ được lưu trực tiếp thành tệp thật trong thư mục này.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handlePickWorkspace}
                  className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                >
                  Chọn thư mục trên máy tính...
                </button>
                <button
                  type="button"
                  onClick={handleUseDefaultWorkspace}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-xl border border-slate-300/60 dark:border-white/15 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-white/10 transition-colors"
                >
                  Tạo mặc định tại Documents/IdeaFlow_Workspace
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ZONE 4: Slim Right System Rail */}
      <div className="no-print ml-2 flex items-stretch shrink-0">
        <RightSystemRail
          theme={theme}
          onToggleTheme={() =>
            setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
          }
          onSyncToNotebook={() => setViewMode('notebook')}
          isTauri={isTauri}
          workspacePath={workspacePath}
          notebookStats={compiledNotebook.stats}
          onLoadSample={handleLoadSample}
          onExportJson={handleExportJson}
          onTriggerImportJson={() => importInputRef.current?.click()}
          onChangeWorkspace={handlePickWorkspace}
          onOpenExplorer={() =>
            workspacePath && openWorkspaceInFileExplorer(workspacePath)
          }
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <EngineWorkspace />
    </ReactFlowProvider>
  );
}
