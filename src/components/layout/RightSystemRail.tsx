import React, { useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  ExternalLink,
  FileJson,
  FolderOpen,
  FolderSync,
  Minus,
  Moon,
  RefreshCw,
  Settings,
  Square,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { NotebookAST, ThemeMode } from '../../types/canvas';

interface RightSystemRailProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSyncToNotebook: () => void;
  isTauri: boolean;
  workspacePath: string | null;
  notebookStats: NotebookAST['stats'];
  onLoadSample: () => void;
  onExportJson: () => void;
  onTriggerImportJson: () => void;
  onChangeWorkspace: () => void;
  onOpenExplorer: () => void;
}

interface RailIconButtonProps {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  active?: boolean;
}

function RailIconButton({
  label,
  onClick,
  children,
  danger = false,
  active = false,
}: RailIconButtonProps) {
  return (
    <div className="relative group/rail flex items-center justify-center">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 ${
          danger
            ? 'text-slate-500 dark:text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400'
            : active
              ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {children}
      </button>
      <span className="pointer-events-none absolute right-full mr-2.5 px-2.5 py-1 rounded-lg glass-pill text-[11px] font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap opacity-0 translate-x-1 group-hover/rail:opacity-100 group-hover/rail:translate-x-0 transition-all duration-150 z-50">
        {label}
      </span>
    </div>
  );
}

export function RightSystemRail({
  theme,
  onToggleTheme,
  onSyncToNotebook,
  isTauri,
  workspacePath,
  notebookStats,
  onLoadSample,
  onExportJson,
  onTriggerImportJson,
  onChangeWorkspace,
  onOpenExplorer,
}: RightSystemRailProps) {
  const [isSyncSpinning, setIsSyncSpinning] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleMinimize = async () => {
    if (!isTauri) return;
    try {
      await getCurrentWindow().minimize();
    } catch {
      // ignore outside tauri
    }
  };

  const handleToggleMaximize = async () => {
    if (isTauri) {
      try {
        await getCurrentWindow().toggleMaximize();
      } catch {
        // ignore
      }
      return;
    }
    if (typeof document !== 'undefined') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  };

  const handleCloseWindow = async () => {
    if (!isTauri) return;
    try {
      await getCurrentWindow().close();
    } catch {
      // ignore
    }
  };

  const handleSyncClick = () => {
    setIsSyncSpinning(true);
    onSyncToNotebook();
    window.setTimeout(() => setIsSyncSpinning(false), 550);
  };

  return (
    <div className="no-print w-11 shrink-0 h-full flex flex-col items-center justify-between py-3 pr-1.5 z-40 relative select-none">
      {/* Top Cluster: Window & Compiler Controls */}
      <div className="glass-rail rounded-full py-1.5 px-1 flex flex-col items-center gap-1">
        <RailIconButton label="Thu nhỏ cửa sổ" onClick={handleMinimize}>
          <Minus className="w-3.5 h-3.5 stroke-[1.75]" />
        </RailIconButton>

        <RailIconButton label="Phóng to / Thu hồi cửa sổ" onClick={handleToggleMaximize}>
          <Square className="w-3 h-3 stroke-[1.75]" />
        </RailIconButton>

        <RailIconButton label="Đóng ứng dụng" onClick={handleCloseWindow} danger>
          <X className="w-3.5 h-3.5 stroke-[1.75]" />
        </RailIconButton>

        <div className="w-5 h-px bg-slate-400/30 dark:bg-white/10 my-0.5" />

        <RailIconButton label="Biên dịch & Đồng bộ sang Notebook" onClick={handleSyncClick}>
          <RefreshCw
            className={`w-3.5 h-3.5 stroke-[1.75] text-indigo-600 dark:text-indigo-400 transition-transform duration-500 ${
              isSyncSpinning ? 'rotate-180' : ''
            }`}
          />
        </RailIconButton>
      </div>

      {/* Bottom Cluster: System Preferences */}
      <div className="glass-rail rounded-full py-1.5 px-1 flex flex-col items-center gap-1 relative">
        <RailIconButton
          label={theme === 'light' ? 'Chế độ Tối (Dark)' : 'Chế độ Sáng (Light)'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? (
            <Moon className="w-3.5 h-3.5 stroke-[1.75]" />
          ) : (
            <Sun className="w-3.5 h-3.5 stroke-[1.75]" />
          )}
        </RailIconButton>

        <RailIconButton
          label="Cài đặt & Dữ liệu"
          onClick={() => setSettingsOpen((prev) => !prev)}
          active={settingsOpen}
        >
          <Settings className="w-3.5 h-3.5 stroke-[1.75]" />
        </RailIconButton>

        {/* Frosted Glass Settings Popover */}
        {settingsOpen && (
          <div className="absolute right-full bottom-0 mr-3 w-64 rounded-2xl glass-panel p-3.5 space-y-3 z-50">
            <div className="flex items-center justify-between border-b border-slate-300/40 dark:border-white/10 pb-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Công cụ & Thư mục
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  onLoadSample();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-left"
              >
                <FolderOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>Nạp sơ đồ mẫu AuraRing</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTriggerImportJson();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-left"
              >
                <Upload className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>Nhập sơ đồ từ JSON</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-left"
              >
                <FileJson className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Xuất sơ đồ ra JSON</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeWorkspace();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-left"
              >
                <FolderSync className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Đổi thư mục làm việc</span>
              </button>

              {isTauri && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenExplorer();
                    setSettingsOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-left"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>Mở trong Explorer / Finder</span>
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-slate-300/40 dark:border-white/10 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="truncate font-mono-tabular" title={workspacePath || ''}>
                {workspacePath || 'Browser Storage'}
              </div>
              <div className="font-mono-tabular">
                {notebookStats.totalNodes} khối · {notebookStats.totalEdges} liên kết ·{' '}
                {notebookStats.compileTimeMs} ms
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
