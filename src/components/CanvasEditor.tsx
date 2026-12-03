import '@xyflow/react/dist/style.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  MiniMap,
  NodeResizer,
  Position,
  ReactFlow,
  addEdge,
  getBezierPath,
  useReactFlow,
  type Connection,
  type EdgeMouseHandler,
  type EdgeProps,
  type NodeProps,
  type OnEdgesChange,
  type OnNodesChange,
} from '@xyflow/react';
import {
  Check,
  FolderKanban,
  Heading,
  Image as ImageIcon,
  Link2,
  Trash2,
  Type as TypeIcon,
  Upload,
  X,
} from 'lucide-react';
import {
  STICKY_COLOR_CONFIG,
  type CanvasEdge,
  type CanvasNode,
  type EdgeLineStyle,
  type HeadingLevel,
  type StickyColor,
  type ThemeMode,
} from '../types/canvas';
import {
  resolveCanvasImageSrc,
  saveImageAssetToWorkspace,
} from '../services/fileStorageService';

const WorkspacePathContext = React.createContext<string | null>(null);

interface CanvasEditorProps {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  onNodesChange: OnNodesChange<CanvasNode>;
  onEdgesChange: OnEdgesChange<CanvasEdge>;
  setNodes: React.Dispatch<React.SetStateAction<CanvasNode[]>>;
  setEdges: React.Dispatch<React.SetStateAction<CanvasEdge[]>>;
  theme: ThemeMode;
  interactionMode: 'pan' | 'select';
  workspacePath: string | null;
  onLoadSample: () => void;
  onAddFirstHeading: () => void;
}

const EDGE_LABEL_PRESETS = [
  'nguyên nhân',
  'giải pháp',
  'bước tiếp theo',
  'tham chiếu',
  'dẫn đến',
];

function NodeHandles({ visible }: { visible: boolean }) {
  const baseClass = `w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 bg-indigo-500 transition-opacity duration-150 ${
    visible ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
  }`;

  return (
    <>
      <Handle id="top" type="source" position={Position.Top} className={baseClass} />
      <Handle id="right" type="source" position={Position.Right} className={baseClass} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={baseClass} />
      <Handle id="left" type="source" position={Position.Left} className={baseClass} />
    </>
  );
}

/* ============================================================================
   1. SECTION / HEADING NODE (H1 / H2)
   ============================================================================ */
function HeadingNode({
  id,
  data,
  selected,
}: NodeProps<Extract<CanvasNode, { type: 'headingNode' }>>) {
  const { setNodes } = useReactFlow<CanvasNode, CanvasEdge>();
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(data.title);
  const [draftSubtitle, setDraftSubtitle] = useState(data.subtitle || '');

  useEffect(() => {
    setDraftTitle(data.title);
    setDraftSubtitle(data.subtitle || '');
  }, [data.title, data.subtitle]);

  const commitChanges = useCallback(() => {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === id && node.type === 'headingNode'
          ? {
              ...node,
              data: {
                ...node.data,
                title: draftTitle.trim() || 'Chương mới',
                subtitle: draftSubtitle.trim(),
              },
            }
          : node
      )
    );
    setIsEditing(false);
  }, [id, draftTitle, draftSubtitle, setNodes]);

  const setLevel = useCallback(
    (level: HeadingLevel) => {
      setNodes((prev) =>
        prev.map((node) =>
          node.id === id && node.type === 'headingNode'
            ? { ...node, data: { ...node.data, level } }
            : node
        )
      );
    },
    [id, setNodes]
  );

  const deleteNode = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setNodes((prev) => prev.filter((n) => n.id !== id));
    },
    [id, setNodes]
  );

  return (
    <div
      onDoubleClick={() => setIsEditing(true)}
      className={`group relative min-w-[290px] max-w-[460px] w-full h-full rounded-2xl border backdrop-blur-xl bg-slate-900/82 text-white dark:bg-indigo-950/75 dark:text-slate-50 transition-all duration-150 ${
        selected
          ? 'border-indigo-400 ring-2 ring-indigo-500/35 shadow-xl'
          : 'border-white/20 dark:border-indigo-400/25 shadow-lg shadow-slate-900/10 hover:border-indigo-300/45'
      }`}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={260}
        minHeight={90}
        lineClassName="!border-indigo-400/60"
        handleClassName="!w-2 !h-2 !bg-indigo-400 !border-slate-900 !rounded-sm"
      />
      <NodeHandles visible={Boolean(selected)} />

      <div className="flex items-center justify-between px-4 pt-2.5 pb-1.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Heading className="w-3.5 h-3.5 text-indigo-300" />
          <span className="text-[11px] font-medium text-slate-300">
            Tiêu đề chương
          </span>
        </div>

        <div className="nodrag flex items-center gap-1">
          <div className="flex items-center rounded bg-white/10 p-0.5 text-[10px] font-mono-tabular">
            {(['h1', 'h2'] as HeadingLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLevel(lvl);
                }}
                className={`px-1.5 py-0.5 rounded uppercase transition-colors ${
                  data.level === lvl
                    ? 'bg-indigo-500 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={commitChanges}
              className="px-2 py-0.5 text-[11px] font-medium bg-indigo-500 hover:bg-indigo-400 text-white rounded"
            >
              Lưu
            </button>
          )}
          <button
            type="button"
            onClick={deleteNode}
            title="Xóa tiêu đề"
            className="p-1 rounded text-slate-400 hover:text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="px-4 py-3">
        {isEditing ? (
          <div
            className="nodrag nowheel space-y-2"
            onKeyDown={(e) => {
              if (e.key === 'Escape') commitChanges();
            }}
          >
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              autoFocus
              placeholder="Tên chương (H1 / H2)..."
              className="w-full px-2.5 py-1.5 text-sm font-bold rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              type="text"
              value={draftSubtitle}
              onChange={(e) => setDraftSubtitle(e.target.value)}
              onBlur={commitChanges}
              placeholder="Mô tả ngắn mở đầu chương (tùy chọn)..."
              className="w-full px-2.5 py-1 text-xs rounded-lg bg-white/10 border border-white/15 text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
        ) : (
          <div className="space-y-1">
            <h2
              className={`font-bold leading-snug text-balance ${
                data.level === 'h1' ? 'text-[17px]' : 'text-[15px]'
              }`}
            >
              {data.title || 'Tiêu đề chương mới'}
            </h2>
            {data.subtitle && (
              <p className="text-xs text-slate-300 leading-relaxed">
                {data.subtitle}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   2. TEXT BLOCK NODE
   ============================================================================ */
function TextBlockNode({
  id,
  data,
  selected,
}: NodeProps<Extract<CanvasNode, { type: 'textBlock' }>>) {
  const { setNodes } = useReactFlow<CanvasNode, CanvasEdge>();
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(data.title);
  const [draftContent, setDraftContent] = useState(data.content);

  useEffect(() => {
    setDraftTitle(data.title);
    setDraftContent(data.content);
  }, [data.title, data.content]);

  const commitChanges = useCallback(() => {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === id && node.type === 'textBlock'
          ? {
              ...node,
              data: {
                ...node.data,
                title: draftTitle.trim(),
                content: draftContent,
              },
            }
          : node
      )
    );
    setIsEditing(false);
  }, [id, draftTitle, draftContent, setNodes]);

  const deleteNode = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setNodes((prev) => prev.filter((n) => n.id !== id));
    },
    [id, setNodes]
  );

  return (
    <div
      onDoubleClick={() => setIsEditing(true)}
      className={`group relative min-w-[270px] max-w-[440px] w-full h-full rounded-2xl glass-node text-slate-900 dark:text-slate-100 transition-all duration-150 ${
        selected
          ? '!border-indigo-500/80 ring-2 ring-indigo-500/30 shadow-xl'
          : 'hover:!border-white/95 dark:hover:!border-white/20'
      }`}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={250}
        minHeight={125}
        lineClassName="!border-indigo-400/60"
        handleClassName="!w-2 !h-2 !bg-indigo-500 !border-white dark:!border-slate-900 !rounded-sm"
      />
      <NodeHandles visible={Boolean(selected)} />

      <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-slate-300/35 dark:border-white/10">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <TypeIcon className="w-3.5 h-3.5 text-indigo-500" />
          Khối nội dung
        </span>
        <div className="flex items-center gap-1">
          {isEditing ? (
            <button
              type="button"
              onClick={commitChanges}
              className="nodrag inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded transition-colors"
            >
              <Check className="w-3 h-3" />
              Lưu
            </button>
          ) : (
            <span className="text-[11px] text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
              Nhấp đúp sửa
            </span>
          )}
          <button
            type="button"
            onClick={deleteNode}
            title="Xóa khối"
            className="nodrag p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-4">
        {isEditing ? (
          <div
            className="nodrag nowheel space-y-2.5"
            onKeyDown={(e) => e.key === 'Escape' && commitChanges()}
          >
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Tiêu đề mục (tùy chọn)..."
              autoFocus
              className="w-full px-2.5 py-1.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
            <textarea
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              onBlur={commitChanges}
              rows={4}
              placeholder="Nhập nội dung chi tiết..."
              className="w-full px-2.5 py-1.5 text-[13px] leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            {data.title && (
              <h3 className="text-[14.5px] font-semibold leading-snug text-slate-900 dark:text-slate-100 text-balance">
                {data.title}
              </h3>
            )}
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
              {data.content || 'Nhấp đúp chuột để nhập mô tả chi tiết.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   3. STICKY NOTE NODE (4 STRUCTURAL SEMANTIC TYPES)
   ============================================================================ */
function StickyNoteNode({
  id,
  data,
  selected,
}: NodeProps<Extract<CanvasNode, { type: 'stickyNote' }>>) {
  const { setNodes } = useReactFlow<CanvasNode, CanvasEdge>();
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(data.content);

  useEffect(() => {
    setDraftContent(data.content);
  }, [data.content]);

  const colorMeta = STICKY_COLOR_CONFIG[data.color] || STICKY_COLOR_CONFIG.yellow;

  const commitContent = useCallback(() => {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === id && node.type === 'stickyNote'
          ? {
              ...node,
              data: {
                ...node.data,
                content: draftContent,
              },
            }
          : node
      )
    );
    setIsEditing(false);
  }, [id, draftContent, setNodes]);

  const setColor = useCallback(
    (color: StickyColor) => {
      setNodes((prev) =>
        prev.map((node) =>
          node.id === id && node.type === 'stickyNote'
            ? {
                ...node,
                data: {
                  ...node.data,
                  color,
                },
              }
            : node
        )
      );
    },
    [id, setNodes]
  );

  const deleteNode = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setNodes((prev) => prev.filter((n) => n.id !== id));
    },
    [id, setNodes]
  );

  return (
    <div
      onDoubleClick={() => setIsEditing(true)}
      className={`group relative w-[260px] min-h-[155px] rounded-2xl border transition-all duration-150 ${colorMeta.cardClass} ${
        selected
          ? 'ring-2 ring-indigo-500/35 shadow-xl shadow-slate-900/12 dark:shadow-black/50'
          : 'shadow-sm hover:shadow-md'
      }`}
    >
      <NodeHandles visible={Boolean(selected)} />

      <div className="flex items-center justify-between px-3.5 pt-3 pb-2 border-b border-black/6 dark:border-white/10">
        <span className={`text-[11px] font-semibold tracking-tight ${colorMeta.labelClass}`}>
          {colorMeta.label}
        </span>

        <div className="flex items-center gap-1.5">
          <div className="nodrag flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {(Object.keys(STICKY_COLOR_CONFIG) as StickyColor[]).map((cKey) => {
              const item = STICKY_COLOR_CONFIG[cKey];
              return (
                <button
                  key={cKey}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setColor(cKey);
                  }}
                  title={`${item.label} → ${item.notebookRole}`}
                  className={`w-3.5 h-3.5 rounded-full ${item.swatchClass} transition-transform ${
                    data.color === cKey
                      ? 'ring-2 ring-offset-1 ring-slate-700 dark:ring-white scale-110'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>
          <button
            type="button"
            onClick={deleteNode}
            title="Xóa ghi chú"
            className="nodrag p-0.5 rounded text-current/60 hover:text-rose-600 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3.5">
        {isEditing ? (
          <textarea
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            onBlur={commitContent}
            onKeyDown={(e) => {
              if (e.key === 'Escape') commitContent();
            }}
            autoFocus
            rows={4}
            placeholder="Nhập nội dung ghi chú..."
            className="nodrag nowheel w-full bg-white/75 dark:bg-black/25 rounded-lg p-2 text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
          />
        ) : (
          <div className="space-y-2">
            <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
              {data.content || 'Nhấp đúp chuột để viết ghi chú...'}
            </p>
            <div className="text-[10.5px] opacity-60 font-medium">
              {colorMeta.notebookRole}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   4. IMAGE CARD NODE
   ============================================================================ */
function ImageCardNode({
  id,
  data,
  selected,
}: NodeProps<Extract<CanvasNode, { type: 'imageCard' }>>) {
  const { setNodes } = useReactFlow<CanvasNode, CanvasEdge>();
  const workspacePath = React.useContext(WorkspacePathContext);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState(
    data.imageUrl?.startsWith('data:') || data.imageUrl?.startsWith('./assets/')
      ? ''
      : data.imageUrl || ''
  );
  const [isEditingCaption, setIsEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(data.caption || '');
  const [imageLoadError, setImageLoadError] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const resolvedImgSrc = useMemo(
    () => resolveCanvasImageSrc(data.imageUrl, workspacePath),
    [data.imageUrl, workspacePath]
  );

  useEffect(() => {
    setCaptionDraft(data.caption || '');
    setImageLoadError(false);
  }, [data.caption, data.imageUrl]);

  const updateImageData = useCallback(
    (patch: Partial<Extract<CanvasNode, { type: 'imageCard' }>['data']>) => {
      setNodes((prev) =>
        prev.map((node) =>
          node.id === id && node.type === 'imageCard'
            ? {
                ...node,
                data: {
                  ...node.data,
                  ...patch,
                },
              }
            : node
        )
      );
    },
    [id, setNodes]
  );

  const processImageFile = async (file: File) => {
    setIsProcessing(true);
    try {
      const { storedPath, fileName } = await saveImageAssetToWorkspace(
        workspacePath,
        file
      );
      updateImageData({
        imageUrl: storedPath,
        fileName,
        caption: data.caption || file.name.replace(/\.[^.]+$/, ''),
      });
      setImageLoadError(false);
      setUrlInputOpen(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processImageFile(file);
    e.target.value = '';
  };

  const handleCardDrop = async (e: React.DragEvent) => {
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      e.preventDefault();
      e.stopPropagation();
      await processImageFile(file);
    }
  };

  const applyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlDraft.trim();
    if (!cleaned) return;
    updateImageData({ imageUrl: cleaned, fileName: 'external-image' });
    setImageLoadError(false);
    setUrlInputOpen(false);
  };

  const commitCaption = () => {
    updateImageData({ caption: captionDraft.trim() });
    setIsEditingCaption(false);
  };

  const deleteNode = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNodes((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div
      className={`group relative w-[310px] rounded-2xl glass-node text-slate-900 dark:text-slate-100 transition-all duration-150 ${
        selected
          ? '!border-indigo-500/80 ring-2 ring-indigo-500/30 shadow-xl'
          : 'hover:!border-white/95 dark:hover:!border-white/20'
      }`}
    >
      <NodeHandles visible={Boolean(selected)} />

      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-300/35 dark:border-white/10">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
          Khối hình ảnh
        </span>
        <div className="nodrag flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Tải ảnh lên từ máy tính"
            className="p-1 rounded text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setUrlInputOpen((prev) => !prev)}
            title="Dán đường dẫn ảnh (URL)"
            className="p-1 rounded text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={deleteNode}
            title="Xóa thẻ ảnh"
            className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {urlInputOpen && (
        <form
          onSubmit={applyUrl}
          className="nodrag nowheel flex items-center gap-1.5 px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-100 dark:border-slate-800"
        >
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/diagram.png"
            className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="px-2 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded transition-colors shrink-0"
          >
            Áp dụng
          </button>
        </form>
      )}

      <div className="p-3" onDragOver={(e) => e.preventDefault()} onDrop={handleCardDrop}>
        {resolvedImgSrc && !imageLoadError ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <img
              src={resolvedImgSrc}
              alt={data.caption || 'Hình ảnh trên bảng vẽ'}
              referrerPolicy="no-referrer"
              onError={() => setImageLoadError(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="nodrag aspect-[4/3] w-full rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex flex-col items-center justify-center p-4 text-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <ImageIcon className="w-4 h-4" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isProcessing
                ? 'Đang tối ưu hóa hình ảnh...'
                : imageLoadError
                  ? 'Không thể tải URL ảnh này.'
                  : 'Tải ảnh từ máy hoặc dán URL'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-md transition-colors"
              >
                Chọn tệp
              </button>
              <button
                type="button"
                onClick={() => setUrlInputOpen(true)}
                className="px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
              >
                Dán URL
              </button>
            </div>
          </div>
        )}

        <div className="mt-2.5" onDoubleClick={() => setIsEditingCaption(true)}>
          {isEditingCaption ? (
            <input
              type="text"
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              onBlur={commitCaption}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') commitCaption();
              }}
              autoFocus
              placeholder="Nhập chú thích cho hình ảnh..."
              className="nodrag nowheel w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          ) : (
            <p
              onClick={() => setIsEditingCaption(true)}
              className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 cursor-text hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {data.caption || 'Nhấp để thêm chú thích hình ảnh...'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. GROUP FRAME NODE (SPATIAL GROUPING CONTAINER)
   ============================================================================ */
function GroupFrameNode({
  id,
  data,
  selected,
}: NodeProps<Extract<CanvasNode, { type: 'groupFrame' }>>) {
  const { setNodes, getNodes } = useReactFlow<CanvasNode, CanvasEdge>();
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(data.title);
  const [draftDesc, setDraftDesc] = useState(data.description || '');

  useEffect(() => {
    setDraftTitle(data.title);
    setDraftDesc(data.description || '');
  }, [data.title, data.description]);

  // Count how many non-group nodes are spatially contained inside this frame
  const containedCount = useMemo(() => {
    const allNodes = getNodes();
    const self = allNodes.find((n) => n.id === id);
    if (!self) return 0;

    const gw =
      self.measured?.width ??
      self.width ??
      (typeof self.style?.width === 'number' ? self.style.width : 560);
    const gh =
      self.measured?.height ??
      self.height ??
      (typeof self.style?.height === 'number' ? self.style.height : 380);
    const gx = self.position.x;
    const gy = self.position.y;

    return allNodes.filter((n) => {
      if (n.type === 'groupFrame') return false;
      const nw =
        n.measured?.width ??
        n.width ??
        (typeof n.style?.width === 'number' ? n.style.width : 280);
      const nh =
        n.measured?.height ??
        n.height ??
        (typeof n.style?.height === 'number' ? n.style.height : 150);
      const cx = n.position.x + nw / 2;
      const cy = n.position.y + nh / 2;
      return cx >= gx && cx <= gx + gw && cy >= gy && cy <= gy + gh;
    }).length;
  }, [getNodes, id]);

  const commitChanges = useCallback(() => {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === id && node.type === 'groupFrame'
          ? {
              ...node,
              data: {
                ...node.data,
                title: draftTitle.trim() || 'Khung gom nhóm',
                description: draftDesc.trim(),
              },
            }
          : node
      )
    );
    setIsEditing(false);
  }, [id, draftTitle, draftDesc, setNodes]);

  const deleteNode = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setNodes((prev) => prev.filter((n) => n.id !== id));
    },
    [id, setNodes]
  );

  return (
    <div
      className={`group relative w-full h-full min-w-[320px] min-h-[240px] rounded-2xl border border-dashed backdrop-blur-[4px] transition-colors ${
        selected
          ? 'border-indigo-500 bg-indigo-500/[0.05] dark:bg-indigo-500/[0.08]'
          : 'border-slate-400/50 dark:border-white/15 bg-white/25 dark:bg-white/[0.03] hover:border-slate-400/80 dark:hover:border-white/25'
      }`}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={320}
        minHeight={240}
        lineClassName="!border-indigo-500"
        handleClassName="!w-2.5 !h-2.5 !bg-indigo-600 !border-white dark:!border-slate-900 !rounded-sm"
      />

      {/* Top Drag & Title Header */}
      <div
        onDoubleClick={() => setIsEditing(true)}
        className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-t-[15px] border-b border-slate-300/40 dark:border-white/10 bg-white/55 dark:bg-slate-900/55 backdrop-blur-md"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <FolderKanban className="w-4 h-4 text-indigo-500 shrink-0" />
          {isEditing ? (
            <div
              className="nodrag nowheel flex items-center gap-2 flex-1"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') commitChanges();
              }}
            >
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                autoFocus
                placeholder="Tên chương / nhóm..."
                className="flex-1 min-w-0 px-2 py-0.5 text-xs font-semibold rounded border border-indigo-400 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={commitChanges}
                className="px-2 py-0.5 text-[11px] font-medium bg-indigo-600 text-white rounded"
              >
                Lưu
              </button>
            </div>
          ) : (
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                {data.title || 'Khung gom nhóm'}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            {containedCount} khối bên trong
          </span>
          <button
            type="button"
            onClick={deleteNode}
            title="Xóa khung nhóm (các node bên trong vẫn giữ nguyên)"
            className="nodrag p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Optional Group Description */}
      {isEditing ? (
        <div className="nodrag px-4 pt-2">
          <input
            type="text"
            value={draftDesc}
            onChange={(e) => setDraftDesc(e.target.value)}
            onBlur={commitChanges}
            placeholder="Mô tả ngắn cho nhóm này..."
            className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 focus:outline-none"
          />
        </div>
      ) : (
        data.description && (
          <div className="px-4 pt-2 text-xs text-slate-500 dark:text-slate-400 pointer-events-none">
            {data.description}
          </div>
        )
      )}
    </div>
  );
}

/* ============================================================================
   CUSTOM LABELED EDGE (ARROW)
   ============================================================================ */
function LabeledEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
  selected,
}: EdgeProps<CanvasEdge>) {
  const { setEdges } = useReactFlow<CanvasNode, CanvasEdge>();
  const [isEditing, setIsEditing] = useState(false);
  const [labelDraft, setLabelDraft] = useState(data?.label || '');

  useEffect(() => {
    setLabelDraft(data?.label || '');
  }, [data?.label]);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isDashed = data?.lineStyle === 'dashed';

  const updateEdgeData = (
    patch: Partial<{ label: string; lineStyle: EdgeLineStyle }>
  ) => {
    setEdges((prev) =>
      prev.map((edge) =>
        edge.id === id
          ? {
              ...edge,
              data: {
                label: edge.data?.label ?? '',
                lineStyle: edge.data?.lineStyle ?? 'solid',
                ...patch,
              },
            }
          : edge
      )
    );
  };

  const commitLabel = () => {
    updateEdgeData({ label: labelDraft.trim() });
    setIsEditing(false);
  };

  const deleteEdge = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEdges((prev) => prev.filter((edge) => edge.id !== id));
  };

  return (
    <>
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        className="react-flow__edge-interaction cursor-pointer"
        onClick={() => setIsEditing(true)}
      />
      <path
        id={id}
        d={edgePath}
        fill="none"
        markerEnd={markerEnd}
        style={{
          stroke: selected ? '#4F46E5' : '#94A3B8',
          strokeWidth: selected ? 2.25 : 1.75,
          strokeDasharray: isDashed ? '6 5' : undefined,
        }}
        className="transition-colors duration-150"
      />

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="nodrag nopan"
        >
          {isEditing ? (
            <div className="w-64 rounded-2xl glass-panel p-3 space-y-2 z-50">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  Nhãn liên kết logic
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitLabel();
                  if (e.key === 'Escape') setIsEditing(false);
                }}
                autoFocus
                placeholder="VD: nguyên nhân, giải pháp..."
                className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-300/60 dark:border-white/15 bg-white/75 dark:bg-black/30 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <div className="flex flex-wrap gap-1">
                {EDGE_LABEL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setLabelDraft(preset);
                      updateEdgeData({ label: preset });
                    }}
                    className="px-2 py-0.5 text-[11px] rounded-md bg-slate-900/5 dark:bg-white/10 hover:bg-indigo-500/15 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-300/40 dark:border-white/10">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateEdgeData({ lineStyle: 'solid' })}
                    className={`px-2 py-1 text-[11px] font-medium rounded-lg ${
                      !isDashed
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Liền nét
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEdgeData({ lineStyle: 'dashed' })}
                    className={`px-2 py-1 text-[11px] font-medium rounded-lg ${
                      isDashed
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Nét đứt
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={deleteEdge}
                    title="Xóa liên kết"
                    className="p-1 text-rose-500 hover:bg-rose-500/15 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={commitLabel}
                    className="px-2.5 py-1 text-[11px] font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg"
                  >
                    Xong
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsEditing(true);
              }}
              className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full transition-all whitespace-nowrap ${
                selected
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'glass-pill text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500'
              }`}
            >
              {data?.label?.trim() ? data.label : 'gắn nhãn...'}
            </button>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

/* ============================================================================
   MAIN CANVAS EDITOR COMPONENT
   ============================================================================ */
export function CanvasEditor({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  setNodes,
  setEdges,
  theme,
  interactionMode,
  workspacePath,
  onLoadSample,
  onAddFirstHeading,
}: CanvasEditorProps) {
  const { screenToFlowPosition } = useReactFlow<CanvasNode, CanvasEdge>();

  const nodeTypes = useMemo(
    () => ({
      headingNode: HeadingNode,
      textBlock: TextBlockNode,
      stickyNote: StickyNoteNode,
      imageCard: ImageCardNode,
      groupFrame: GroupFrameNode,
    }),
    []
  );

  const edgeTypes = useMemo(
    () => ({
      labeledEdge: LabeledEdge,
    }),
    []
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const newEdge: CanvasEdge = {
        ...connection,
        id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'labeledEdge',
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
        data: {
          label: 'bước tiếp theo',
          lineStyle: 'solid',
        },
      };
      setEdges((eds) => addEdge(newEdge, eds));
    },
    [setEdges]
  );

  const handleEdgeDoubleClick: EdgeMouseHandler<CanvasEdge> = useCallback(
    (_event, clickedEdge) => {
      setEdges((prev) =>
        prev.map((e) => (e.id === clickedEdge.id ? { ...e, selected: true } : e))
      );
    },
    [setEdges]
  );

  const handleCanvasDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      const files = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith('image/')
      );
      if (files.length === 0) return;
      e.preventDefault();

      const dropPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const createdNodes: CanvasNode[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const { storedPath, fileName } = await saveImageAssetToWorkspace(
          workspacePath,
          file
        );
        createdNodes.push({
          id: `image-${Date.now()}-${i}`,
          type: 'imageCard',
          position: {
            x: Math.round(dropPos.x - 150 + i * 32),
            y: Math.round(dropPos.y - 110 + i * 32),
          },
          data: {
            imageUrl: storedPath,
            fileName,
            caption: file.name.replace(/\.[^.]+$/, ''),
          },
        });
      }
      setNodes((prev) => [...prev, ...createdNodes]);
    },
    [screenToFlowPosition, setNodes, workspacePath]
  );

  return (
    <WorkspacePathContext.Provider value={workspacePath}>
      <div
        className="relative w-full h-full"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault();
        }}
        onDrop={handleCanvasDrop}
      >
        <ReactFlow<CanvasNode, CanvasEdge>
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onEdgeDoubleClick={handleEdgeDoubleClick}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          connectionMode={ConnectionMode.Loose}
          panOnDrag={interactionMode === 'pan'}
          selectionOnDrag={interactionMode === 'select'}
          multiSelectionKeyCode={['Meta', 'Control', 'Shift']}
          fitView
          fitViewOptions={{ padding: 0.16 }}
          minZoom={0.2}
          maxZoom={2}
          deleteKeyCode={['Backspace', 'Delete']}
          className={`bg-transparent ${theme === 'dark' ? 'dark' : ''}`}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1.2}
            color={
              theme === 'dark'
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 23, 42, 0.12)'
            }
          />
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            className="!hidden md:!block !mb-16 !mr-4 !bg-white/55 dark:!bg-slate-900/55 !backdrop-blur-xl !border !border-white/65 dark:!border-white/10 !rounded-2xl overflow-hidden !shadow-sm"
            maskColor={
              theme === 'dark'
                ? 'rgba(18, 20, 23, 0.65)'
                : 'rgba(226, 229, 233, 0.65)'
            }
            nodeColor={(n) => {
              if (n.type === 'groupFrame') return 'rgba(148, 163, 184, 0.5)';
              if (n.type === 'headingNode') return '#1E293B';
              if (n.type === 'stickyNote') {
                const color = n.data.color;
                if (color === 'yellow') return '#FBBF24';
                if (color === 'blue') return '#38BDF8';
                if (color === 'pink') return '#FB7185';
                return '#34D399';
              }
              return '#6366F1';
            }}
          />
        </ReactFlow>

        {/* Empty Canvas Frosted State */}
        {nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="pointer-events-auto max-w-md w-full rounded-2xl glass-panel p-6 text-center">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Bảng vẽ ý tưởng đang trống
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Sử dụng thanh công cụ phía dưới để thêm Tiêu đề, Văn bản, Sticky Note, Hình ảnh hoặc Khung gom nhóm.
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onAddFirstHeading}
                  className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-300/60 dark:border-white/15 bg-white/70 dark:bg-white/10 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/15 transition-colors"
                >
                  Tạo chương đầu tiên
                </button>
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                >
                  Nạp Sơ Đồ Mẫu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </WorkspacePathContext.Provider>
  );
}
