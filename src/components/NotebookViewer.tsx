import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  ImageOff,
  Info,
  ListTree,
  Square,
  X,
} from 'lucide-react';
import type { NotebookAST, NotebookBlockAST } from '../types/canvas';
import { resolveCanvasImageSrc } from '../services/fileStorageService';

interface NotebookViewerProps {
  notebook: NotebookAST;
  workspacePath: string | null;
  showToc: boolean;
  onCloseToc?: () => void;
  allCollapsed: boolean;
  onSelectNode?: (nodeId: string) => void;
}

interface ChapterSection {
  id: string;
  heading: NotebookBlockAST;
  children: NotebookBlockAST[];
}

function EdgeConnector({ label }: { label?: string }) {
  if (!label) return null;
  return (
    <span className="inline-flex items-center gap-1 mr-2 font-sans text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-500/12 dark:bg-indigo-400/15 border border-indigo-400/30 px-1.5 py-0.5 rounded-md align-baseline">
      <span>{label}</span>
      <ArrowRight className="w-3 h-3 shrink-0" />
    </span>
  );
}

export function NotebookViewer({
  notebook,
  workspacePath,
  showToc,
  onCloseToc,
  allCollapsed,
  onSelectNode,
}: NotebookViewerProps) {
  const [activeTab, setActiveTab] = useState<'rendered' | 'markdown'>('rendered');
  const [copiedMd, setCopiedMd] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const { introBlocks, sections } = useMemo(() => {
    const intro: NotebookBlockAST[] = [];
    const grouped: ChapterSection[] = [];
    let current: ChapterSection | null = null;

    for (const block of notebook.blocks) {
      const isChapterHeading =
        block.kind === 'heading' &&
        (block.headingLevel === 1 || block.headingLevel === 2);

      if (isChapterHeading) {
        current = {
          id: block.anchorId || block.id,
          heading: block,
          children: [],
        };
        grouped.push(current);
      } else if (current) {
        current.children.push(block);
      } else {
        intro.push(block);
      }
    }

    return { introBlocks: intro, sections: grouped };
  }, [notebook.blocks]);

  // Sync all sections when BottomContextDock's collapse-all toggle changes
  useEffect(() => {
    setCollapsedChapters(() => {
      const next: Record<string, boolean> = {};
      for (const sec of sections) {
        next[sec.id] = allCollapsed;
      }
      return next;
    });
  }, [allCollapsed, sections]);

  const scrollToAnchor = (anchorId: string) => {
    // Auto-expand target section if collapsed
    setCollapsedChapters((prev) => ({ ...prev, [anchorId]: false }));
    window.requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const target = container.querySelector(
        `[data-anchor-id="${CSS.escape(anchorId)}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const toggleSection = (sectionId: string) => {
    setCollapsedChapters((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const toggleChecklist = (blockId: string) => {
    setCheckedIds((prev) => ({ ...prev, [blockId]: !prev[blockId] }));
  };

  const handleCopyMarkdown = async () => {
    await navigator.clipboard.writeText(notebook.markdown);
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
  };

  const renderBlock = (block: NotebookBlockAST) => {
    switch (block.kind) {
      case 'heading': {
        return (
          <h3
            key={block.id}
            onClick={() => onSelectNode?.(block.sourceNodeId)}
            className="text-[16px] font-semibold text-slate-900 dark:text-slate-100 pt-3 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
          >
            <EdgeConnector label={block.edgeLabel} />
            {block.text}
          </h3>
        );
      }

      case 'paragraph':
        return (
          <p
            key={block.id}
            className="font-serif-editorial text-[15.5px] leading-[1.82] text-slate-700 dark:text-slate-300 whitespace-pre-wrap"
          >
            <EdgeConnector label={block.edgeLabel} />
            {block.title && (
              <strong className="font-sans font-semibold text-slate-900 dark:text-slate-100 mr-1.5">
                {block.title}:
              </strong>
            )}
            {block.text}
          </p>
        );

      case 'emphasized_paragraph':
        return (
          <div
            key={block.id}
            className="print-avoid-break rounded-xl border border-amber-300/45 dark:border-amber-400/20 border-l-[3px] border-l-amber-400 bg-amber-100/45 dark:bg-amber-500/12 backdrop-blur-md px-4 py-3 text-[14.5px] leading-relaxed text-amber-950 dark:text-amber-100 italic"
          >
            <EdgeConnector label={block.edgeLabel} />
            {block.text}
          </div>
        );

      case 'info_callout':
        return (
          <div
            key={block.id}
            className="print-avoid-break rounded-xl border border-sky-300/45 dark:border-sky-400/20 border-l-[3px] border-l-sky-400 bg-sky-100/45 dark:bg-sky-500/12 backdrop-blur-md px-4 py-3.5 space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>Dữ liệu / Dẫn chứng</span>
            </div>
            <p className="text-[14px] leading-relaxed text-sky-950 dark:text-sky-100 whitespace-pre-wrap">
              <EdgeConnector label={block.edgeLabel} />
              {block.text}
            </p>
          </div>
        );

      case 'warning_callout':
        return (
          <div
            key={block.id}
            className="print-avoid-break rounded-xl border border-rose-300/45 dark:border-rose-400/20 border-l-[3px] border-l-rose-400 bg-rose-100/45 dark:bg-rose-500/12 backdrop-blur-md px-4 py-3.5 space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Vấn đề / Rủi ro</span>
            </div>
            <p className="text-[14px] leading-relaxed text-rose-950 dark:text-rose-100 whitespace-pre-wrap">
              <EdgeConnector label={block.edgeLabel} />
              {block.text}
            </p>
          </div>
        );

      case 'checklist_item': {
        const isChecked = Boolean(checkedIds[block.id]);
        return (
          <button
            key={block.id}
            type="button"
            onClick={() => toggleChecklist(block.id)}
            className="print-avoid-break w-full text-left flex items-start gap-2.5 rounded-xl border border-emerald-300/45 dark:border-emerald-400/20 border-l-[3px] border-l-emerald-400 bg-emerald-100/45 dark:bg-emerald-500/12 backdrop-blur-md px-4 py-3 hover:bg-emerald-100/65 dark:hover:bg-emerald-500/20 transition-colors"
          >
            {isChecked ? (
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Square className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            )}
            <span
              className={`text-[14px] leading-relaxed text-emerald-950 dark:text-emerald-100 ${
                isChecked ? 'line-through opacity-65' : ''
              }`}
            >
              <EdgeConnector label={block.edgeLabel} />
              {block.text}
            </span>
          </button>
        );
      }

      case 'image': {
        const displaySrc = block.imageUrl
          ? resolveCanvasImageSrc(block.imageUrl, workspacePath)
          : '';
        return (
          <figure
            key={block.id}
            className="print-avoid-break my-3 rounded-2xl border border-slate-300/50 dark:border-white/10 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md overflow-hidden"
          >
            {block.edgeLabel && (
              <div className="px-4 pt-3">
                <EdgeConnector label={block.edgeLabel} />
              </div>
            )}
            {displaySrc ? (
              <div className="bg-slate-900/5 dark:bg-black/25 max-h-[380px] overflow-hidden flex items-center justify-center">
                <img
                  src={displaySrc}
                  alt={block.imageCaption || block.text}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="p-6 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <ImageOff className="w-4 h-4" />
                <span>Chưa có tệp/URL hình ảnh</span>
              </div>
            )}
            {block.imageCaption && (
              <figcaption className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-300/40 dark:border-white/10">
                {block.imageCaption}
              </figcaption>
            )}
          </figure>
        );
      }

      case 'bullet_item': {
        const paddingLeft = 14 + block.indentLevel * 20;
        const isChecklist = block.bulletSubKind === 'checklist';
        const isChecked = Boolean(checkedIds[block.id]);

        return (
          <div
            key={block.id}
            style={{ paddingLeft: `${paddingLeft}px` }}
            className="relative text-[14.5px] leading-relaxed text-slate-700 dark:text-slate-300"
          >
            <div className="flex items-start gap-2.5">
              {isChecklist ? (
                <button
                  type="button"
                  onClick={() => toggleChecklist(block.id)}
                  className="mt-1 shrink-0 text-emerald-600 dark:text-emerald-400"
                >
                  {isChecked ? (
                    <CheckSquare className="w-3.5 h-3.5" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span
                  aria-hidden="true"
                  className="mt-2.5 w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0"
                />
              )}

              <div className="min-w-0 flex-1 space-y-2">
                <div className={isChecklist && isChecked ? 'line-through opacity-65' : ''}>
                  <EdgeConnector label={block.edgeLabel} />
                  {block.bulletSubKind === 'warning' && (
                    <span className="font-semibold text-rose-700 dark:text-rose-300 mr-1">
                      Cảnh báo:
                    </span>
                  )}
                  {block.bulletSubKind === 'info' && (
                    <span className="font-semibold text-sky-700 dark:text-sky-300 mr-1">
                      Dữ liệu:
                    </span>
                  )}
                  <span className={block.bulletSubKind === 'idea' ? 'italic' : ''}>
                    {block.text}
                  </span>
                </div>

                {block.bulletSubKind === 'image' && block.imageUrl && (
                  <img
                    src={resolveCanvasImageSrc(block.imageUrl, workspacePath)}
                    alt={block.imageCaption || block.text}
                    referrerPolicy="no-referrer"
                    className="max-h-52 rounded-xl border border-slate-300/50 dark:border-white/10 object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        );
      }

      case 'cross_reference': {
        const paddingLeft = 14 + block.indentLevel * 20;
        return (
          <div
            key={block.id}
            style={{ paddingLeft: `${paddingLeft}px` }}
            className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400"
          >
            <span
              aria-hidden="true"
              className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0"
            />
            <div>
              <EdgeConnector label={block.edgeLabel} />
              <span>Tham chiếu tới: </span>
              {block.targetAnchorId ? (
                <button
                  type="button"
                  onClick={() => scrollToAnchor(block.targetAnchorId!)}
                  className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {block.text}
                </button>
              ) : (
                <span className="font-medium">{block.text}</span>
              )}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <section className="print-notebook-root relative w-full h-full flex flex-col overflow-hidden">
      {/* Floating Table of Contents Card (Toggled from Bottom Dock) */}
      {showToc && (
        <aside
          aria-label="Mục lục nổi"
          className="no-print absolute top-20 left-5 z-30 w-64 max-h-[62vh] rounded-2xl glass-panel flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-300/40 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <ListTree className="w-3.5 h-3.5 text-indigo-500" />
              <span>Mục lục</span>
            </div>
            {onCloseToc && (
              <button
                type="button"
                onClick={onCloseToc}
                aria-label="Đóng mục lục"
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="p-2.5 overflow-y-auto ideaflow-scroll">
            {notebook.toc.length === 0 ? (
              <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">
                Chưa có chương H1 / H2 nào.
              </p>
            ) : (
              <ul className="space-y-1 text-xs">
                {notebook.toc.map((item) => (
                  <li key={item.id} className={item.level === 2 ? 'pl-3' : ''}>
                    <button
                      type="button"
                      onClick={() => scrollToAnchor(item.id)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/10 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors truncate"
                    >
                      {item.text}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      )}

      {/* Centered Editorial Reading Surface */}
      <div
        ref={scrollContainerRef}
        className="print-notebook-scroll flex-1 overflow-y-auto ideaflow-scroll px-6 sm:px-10 pt-20 pb-28"
      >
        <div className="max-w-[760px] mx-auto space-y-8">
          {/* Document Header */}
          <header className="space-y-3 border-b border-slate-300/45 dark:border-white/10 pb-6">
            <div className="no-print flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                <span>{notebook.stats.totalNodes} khối</span>
                <span aria-hidden="true">·</span>
                <span>{notebook.stats.totalEdges} liên kết</span>
                <span aria-hidden="true">·</span>
                <span>{notebook.stats.compileTimeMs} ms</span>
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 rounded-full glass-pill">
                <button
                  type="button"
                  onClick={() => setActiveTab('rendered')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full transition-all ${
                    activeTab === 'rendered'
                      ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Đọc</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('markdown')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full transition-all ${
                    activeTab === 'markdown'
                      ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Markdown</span>
                </button>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {notebook.projectTitle}
            </h1>
          </header>

          {notebook.blocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-400/50 dark:border-white/15 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Chưa có nội dung để biên dịch
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chuyển sang tab Canvas để thêm các khối ý tưởng và liên kết mũi tên.
              </p>
            </div>
          ) : activeTab === 'markdown' ? (
            <div className="space-y-3">
              <div className="no-print flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Mã nguồn Markdown chuẩn đồng bộ theo thời gian thực
                </span>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full glass-pill text-slate-700 dark:text-slate-200 hover:scale-[1.02] transition-transform"
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-5 rounded-2xl border border-slate-300/45 dark:border-white/10 bg-white/60 dark:bg-black/30 backdrop-blur-md text-xs leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto font-mono-tabular whitespace-pre-wrap">
                {notebook.markdown}
              </pre>
            </div>
          ) : (
            <div className="space-y-7">
              {introBlocks.length > 0 && (
                <div className="space-y-4">{introBlocks.map(renderBlock)}</div>
              )}

              {sections.map((section) => {
                const isCollapsed = Boolean(collapsedChapters[section.id]);
                const isH1 = section.heading.headingLevel === 1;

                return (
                  <article
                    key={section.id}
                    data-anchor-id={section.id}
                    className="scroll-mt-24 space-y-4"
                  >
                    <div className="flex items-start gap-2 border-b border-slate-300/40 dark:border-white/10 pb-2">
                      <button
                        type="button"
                        onClick={() => toggleSection(section.id)}
                        aria-label={isCollapsed ? 'Mở rộng chương' : 'Thu gọn chương'}
                        className="no-print mt-1 p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors shrink-0"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectNode?.(section.heading.sourceNodeId)}
                        className={`text-left flex-1 font-bold tracking-tight text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors text-balance ${
                          isH1 ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                        }`}
                      >
                        <EdgeConnector label={section.heading.edgeLabel} />
                        {section.heading.text}
                      </button>
                    </div>

                    {!isCollapsed && section.children.length > 0 && (
                      <div className="space-y-4 pl-1 sm:pl-3">
                        {section.children.map(renderBlock)}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
