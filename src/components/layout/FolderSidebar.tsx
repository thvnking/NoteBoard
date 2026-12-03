import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  FilePlus,
  FileText,
  Folder,
  FolderSync,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectFileEntry } from '../../types/canvas';

interface FolderSidebarProps {
  isOpen: boolean;
  workspacePath: string | null;
  isTauri: boolean;
  projects: ProjectFileEntry[];
  activeFileName: string | null;
  onSelectProject: (fileName: string) => void;
  onCreateProject: (title: string) => void;
  onRenameProject: (oldFileName: string, newTitle: string) => void;
  onDeleteProject: (fileName: string) => void;
  onChangeWorkspace: () => void;
  onOpenExplorer: () => void;
}

export function FolderSidebar({
  isOpen,
  workspacePath,
  isTauri,
  projects,
  activeFileName,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  onChangeWorkspace,
  onOpenExplorer,
}: FolderSidebarProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [renamingFile, setRenamingFile] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<string | null>(null);

  const folderShortName = workspacePath
    ? workspacePath.split(/[\\/]/).filter(Boolean).pop() || workspacePath
    : 'IdeaFlow_Workspace';

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `Bảng vẽ ${projects.length + 1}`;
    onCreateProject(title);
    setNewTitle('');
    setIsCreating(false);
  };

  const handleRenameSubmit = (e: React.FormEvent, oldFileName: string) => {
    e.preventDefault();
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameProject(oldFileName, trimmed);
    }
    setRenamingFile(null);
  };

  return (
    <aside
      aria-hidden={!isOpen}
      style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
      className={`no-print h-full shrink-0 overflow-hidden transition-[width,opacity,margin] duration-300 ${
        isOpen ? 'w-64 opacity-100 mr-2.5' : 'w-0 opacity-0 mr-0 pointer-events-none'
      }`}
    >
      <div className="w-64 h-full rounded-2xl glass-panel flex flex-col overflow-hidden select-none">
        {/* Minimalist Folder Tree Header */}
        <div className="px-4 pt-4 pb-3 border-b border-slate-300/35 dark:border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <Folder className="w-4 h-4 stroke-[1.6] text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div
                title={workspacePath || ''}
                className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                {folderShortName}
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                {isTauri ? 'Thư mục máy tính' : 'Bộ nhớ cục bộ'}
              </div>
            </div>
          </div>
        </div>

        {/* Inline New File Input */}
        {isCreating && (
          <form
            onSubmit={handleCreateSubmit}
            className="p-3 border-b border-slate-300/35 dark:border-white/10 space-y-2"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              autoFocus
              placeholder="Tên tệp dự án mới..."
              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-indigo-400/70 bg-white/75 dark:bg-black/30 text-slate-900 dark:text-slate-100 focus:outline-none"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 py-1 text-[11px] font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
              >
                Tạo
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  setNewTitle('');
                }}
                className="px-2.5 py-1 text-[11px] rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
              >
                Hủy
              </button>
            </div>
          </form>
        )}

        {/* Directory Tree & .ideaflow.json Files */}
        <div className="flex-1 overflow-y-auto ideaflow-scroll px-2.5 py-3 space-y-1">
          {/* Subtle assets/ folder representation */}
          <div className="flex items-center gap-2 px-2.5 py-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
            <Folder className="w-3.5 h-3.5 stroke-[1.5] shrink-0 opacity-75" />
            <span className="truncate font-mono-tabular">assets/</span>
          </div>

          {projects.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Chưa có tệp .ideaflow.json nào.
            </div>
          ) : (
            projects.map((proj) => {
              const isActive = proj.fileName === activeFileName;
              const isRenaming = renamingFile === proj.fileName;
              const isConfirmDelete = confirmDeleteFile === proj.fileName;

              return (
                <div
                  key={proj.fileName}
                  className={`group rounded-xl transition-all duration-150 ${
                    isActive
                      ? 'bg-white/80 dark:bg-white/10 shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                      : 'hover:bg-slate-900/5 dark:hover:bg-white/6'
                  }`}
                >
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => handleRenameSubmit(e, proj.fileName)}
                      className="p-2 flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setRenamingFile(null);
                        }}
                        className="flex-1 min-w-0 px-2 py-1 text-xs rounded-lg border border-indigo-400 bg-white/85 dark:bg-black/40 text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="p-1 text-indigo-600 dark:text-indigo-400"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingFile(null)}
                        className="p-1 text-slate-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.fileName)}
                        title={proj.fileName}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left"
                      >
                        <FileText
                          className={`w-3.5 h-3.5 stroke-[1.6] shrink-0 ${
                            isActive
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <span
                          className={`text-xs truncate ${
                            isActive
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {proj.title}
                        </span>
                      </button>

                      {/* Hover actions OR circular node count badge */}
                      <div className="flex items-center gap-1 shrink-0">
                        {isConfirmDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProject(proj.fileName);
                                setConfirmDeleteFile(null);
                              }}
                              className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-rose-600 text-white"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFile(null)}
                              className="p-0.5 text-slate-400"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="hidden group-hover:flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingFile(proj.fileName);
                                  setRenameDraft(proj.title);
                                }}
                                title="Đổi tên"
                                className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFile(proj.fileName)}
                                title="Xóa tệp"
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                            <span
                              title={`${proj.nodeCount} khối`}
                              className="group-hover:hidden w-5 h-5 rounded-full bg-slate-900/6 dark:bg-white/10 text-[10px] font-medium font-mono-tabular text-slate-600 dark:text-slate-300 flex items-center justify-center"
                            >
                              {proj.nodeCount}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Compact Icon Cluster */}
        <div className="px-3 py-2.5 border-t border-slate-300/35 dark:border-white/10 flex items-center justify-around">
          <button
            type="button"
            onClick={onChangeWorkspace}
            title="Chọn thư mục gốc"
            aria-label="Chọn thư mục gốc"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
          >
            <FolderSync className="w-4 h-4 stroke-[1.7]" />
          </button>

          <button
            type="button"
            onClick={() => setIsCreating((prev) => !prev)}
            title="Tạo file mới"
            aria-label="Tạo file mới"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
          >
            <FilePlus className="w-4 h-4 stroke-[1.7]" />
          </button>

          <button
            type="button"
            onClick={onOpenExplorer}
            disabled={!isTauri}
            title={
              isTauri
                ? 'Mở thư mục trong Explorer / Finder'
                : 'Chỉ khả dụng trên Desktop Tauri'
            }
            aria-label="Mở thư mục trong Explorer / Finder"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 hover:text-indigo-600 dark:hover:text-indigo-300 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <ExternalLink className="w-4 h-4 stroke-[1.7]" />
          </button>
        </div>
      </div>
    </aside>
  );
}
