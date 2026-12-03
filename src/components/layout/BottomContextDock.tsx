import React, { useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
  BoxSelect,
  ChevronsUpDown,
  FileCode,
  Hand,
  Heading,
  ImagePlus,
  ListTree,
  Maximize2,
  MousePointer2,
  Printer,
  StickyNote,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  STICKY_COLOR_CONFIG,
  type CanvasEdge,
  type CanvasNode,
  type StickyColor,
} from '../../types/canvas';

interface BottomContextDockProps {
  activeView: 'canvas' | 'notebook';
  interactionMode: 'pan' | 'select';
  onToggleInteractionMode: () => void;
  onAddHeading: () => void;
  onAddText: () => void;
  onAddSticky: (color: StickyColor) => void;
  onAddImage: () => void;
  onAddGroup: () => void;
  // Notebook controls
  showToc: boolean;
  onToggleToc: () => void;
  allCollapsed: boolean;
  onToggleCollapseAll: () => void;
  onExportMarkdown: () => void;
  onPrintPdf: () => void;
}

interface DockIconProps {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}

function DockIconButton({ label, onClick, active = false, children }: DockIconProps) {
  return (
    <div className="relative group/dock flex items-center justify-center">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-150 ${
          active
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/12 hover:scale-105'
        }`}
      >
        {children}
      </button>
      <span className="pointer-events-none absolute bottom-full mb-2.5 px-2.5 py-1 rounded-lg glass-pill text-[11px] font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap opacity-0 translate-y-1 group-hover/dock:opacity-100 group-hover/dock:translate-y-0 transition-all duration-150 z-50">
        {label}
      </span>
    </div>
  );
}

export function BottomContextDock({
  activeView,
  interactionMode,
  onToggleInteractionMode,
  onAddHeading,
  onAddText,
  onAddSticky,
  onAddImage,
  onAddGroup,
  showToc,
  onToggleToc,
  allCollapsed,
  onToggleCollapseAll,
  onExportMarkdown,
  onPrintPdf,
}: BottomContextDockProps) {
  const { zoomIn, zoomOut, fitView } = useReactFlow<CanvasNode, CanvasEdge>();
  const [stickyPickerOpen, setStickyPickerOpen] = useState(false);

  return (
    <div className="no-print pointer-events-none absolute bottom-5 inset-x-0 flex justify-center px-4 z-30">
      <div className="pointer-events-auto relative glass-pill rounded-full px-2.5 py-1.5 flex items-center gap-1 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
        {activeView === 'canvas' ? (
          <>
            {/* Select / Move mode */}
            <DockIconButton
              label={
                interactionMode === 'select'
                  ? 'Đang ở chế độ Chọn vùng (bấm để Di chuyển)'
                  : 'Đang ở chế độ Di chuyển (bấm để Chọn nhiều)'
              }
              onClick={onToggleInteractionMode}
              active={interactionMode === 'select'}
            >
              {interactionMode === 'select' ? (
                <MousePointer2 className="w-4 h-4 stroke-[1.75]" />
              ) : (
                <Hand className="w-4 h-4 stroke-[1.75]" />
              )}
            </DockIconButton>

            <div className="w-px h-5 bg-slate-400/25 dark:bg-white/10 mx-0.5" />

            {/* Heading Node */}
            <DockIconButton label="Thêm Tiêu đề Chương (H1/H2)" onClick={onAddHeading}>
              <Heading className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            {/* Text Block */}
            <DockIconButton label="Thêm Khối văn bản" onClick={onAddText}>
              <Type className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            {/* Sticky Note + 4-dot Color Picker Popup */}
            <div className="relative">
              <DockIconButton
                label="Thêm Sticky Note (4 phân loại màu)"
                onClick={() => setStickyPickerOpen((prev) => !prev)}
                active={stickyPickerOpen}
              >
                <StickyNote className="w-4 h-4 stroke-[1.75]" />
              </DockIconButton>

              {stickyPickerOpen && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 glass-pill rounded-full px-2.5 py-2 flex items-center gap-2 z-50">
                  {(Object.keys(STICKY_COLOR_CONFIG) as StickyColor[]).map((cKey) => {
                    const meta = STICKY_COLOR_CONFIG[cKey];
                    return (
                      <div key={cKey} className="relative group/dot flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            onAddSticky(cKey);
                            setStickyPickerOpen(false);
                          }}
                          aria-label={meta.label}
                          className={`w-5 h-5 rounded-full ${meta.swatchClass} ring-2 ring-white/80 dark:ring-slate-900/80 hover:scale-120 transition-transform`}
                        />
                        <span className="pointer-events-none absolute bottom-full mb-2 px-2 py-0.5 rounded-md glass-pill text-[10.5px] font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap opacity-0 group-hover/dot:opacity-100 transition-opacity">
                          {meta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Image Card */}
            <DockIconButton label="Thêm Hình ảnh" onClick={onAddImage}>
              <ImagePlus className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            {/* Group Frame */}
            <DockIconButton label="Thêm Khung gom nhóm" onClick={onAddGroup}>
              <BoxSelect className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            <div className="w-px h-5 bg-slate-400/25 dark:bg-white/10 mx-0.5" />

            {/* Zoom & Fit View */}
            <DockIconButton label="Phóng to" onClick={() => zoomIn({ duration: 200 })}>
              <ZoomIn className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            <DockIconButton label="Thu nhỏ" onClick={() => zoomOut({ duration: 200 })}>
              <ZoomOut className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            <DockIconButton
              label="Căn vừa toàn bộ (Fit View)"
              onClick={() => fitView({ padding: 0.16, duration: 260 })}
            >
              <Maximize2 className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>
          </>
        ) : (
          <>
            {/* Notebook Mode Controls */}
            <DockIconButton
              label={showToc ? 'Ẩn Mục lục nổi' : 'Hiện Mục lục nổi'}
              onClick={onToggleToc}
              active={showToc}
            >
              <ListTree className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            <DockIconButton
              label={allCollapsed ? 'Mở rộng tất cả các mục' : 'Thu gọn tất cả các mục'}
              onClick={onToggleCollapseAll}
              active={allCollapsed}
            >
              <ChevronsUpDown className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            <div className="w-px h-5 bg-slate-400/25 dark:bg-white/10 mx-0.5" />

            <DockIconButton label="Xuất file Markdown (.md)" onClick={onExportMarkdown}>
              <FileCode className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>

            <DockIconButton label="In / Xuất PDF" onClick={onPrintPdf}>
              <Printer className="w-4 h-4 stroke-[1.75]" />
            </DockIconButton>
          </>
        )}
      </div>
    </div>
  );
}
