import type { Edge, Node } from '@xyflow/react';

export type ThemeMode = 'light' | 'dark';

export type ViewMode = 'canvas' | 'notebook';

export type StickyColor = 'yellow' | 'blue' | 'pink' | 'green';

export type EdgeLineStyle = 'solid' | 'dashed';

export type HeadingLevel = 'h1' | 'h2';

export interface StickyColorMeta {
  id: StickyColor;
  label: string;
  notebookRole: string;
  swatchClass: string;
  cardClass: string;
  labelClass: string;
}

export const STICKY_COLOR_CONFIG: Record<StickyColor, StickyColorMeta> = {
  yellow: {
    id: 'yellow',
    label: 'Ý tưởng',
    notebookRole: 'Đoạn văn nhấn mạnh',
    swatchClass: 'bg-amber-400',
    cardClass:
      'bg-amber-100/60 border-amber-300/65 text-amber-950 backdrop-blur-md dark:bg-amber-500/15 dark:border-amber-400/25 dark:text-amber-50',
    labelClass: 'text-amber-700 dark:text-amber-300',
  },
  blue: {
    id: 'blue',
    label: 'Dữ liệu / Dẫn chứng',
    notebookRole: 'Info Callout',
    swatchClass: 'bg-sky-400',
    cardClass:
      'bg-sky-100/60 border-sky-300/65 text-sky-950 backdrop-blur-md dark:bg-sky-500/15 dark:border-sky-400/25 dark:text-sky-50',
    labelClass: 'text-sky-700 dark:text-sky-300',
  },
  pink: {
    id: 'pink',
    label: 'Vấn đề / Rủi ro',
    notebookRole: 'Warning Callout',
    swatchClass: 'bg-rose-400',
    cardClass:
      'bg-rose-100/60 border-rose-300/65 text-rose-950 backdrop-blur-md dark:bg-rose-500/15 dark:border-rose-400/25 dark:text-rose-50',
    labelClass: 'text-rose-700 dark:text-rose-300',
  },
  green: {
    id: 'green',
    label: 'Kết luận / Hành động',
    notebookRole: 'Checklist (- [ ])',
    swatchClass: 'bg-emerald-400',
    cardClass:
      'bg-emerald-100/60 border-emerald-300/65 text-emerald-950 backdrop-blur-md dark:bg-emerald-500/15 dark:border-emerald-400/25 dark:text-emerald-50',
    labelClass: 'text-emerald-700 dark:text-emerald-300',
  },
};

export interface HeadingNodeData extends Record<string, unknown> {
  title: string;
  subtitle?: string;
  level: HeadingLevel;
}

export interface TextBlockData extends Record<string, unknown> {
  title: string;
  content: string;
}

export interface StickyNoteData extends Record<string, unknown> {
  content: string;
  color: StickyColor;
}

export interface ImageCardData extends Record<string, unknown> {
  imageUrl: string;
  caption: string;
  fileName?: string;
}

export interface GroupFrameData extends Record<string, unknown> {
  title: string;
  description?: string;
}

export type CanvasNode =
  | Node<HeadingNodeData, 'headingNode'>
  | Node<TextBlockData, 'textBlock'>
  | Node<StickyNoteData, 'stickyNote'>
  | Node<ImageCardData, 'imageCard'>
  | Node<GroupFrameData, 'groupFrame'>;

export interface LabeledEdgeData extends Record<string, unknown> {
  label: string;
  lineStyle: EdgeLineStyle;
}

export type CanvasEdge = Edge<LabeledEdgeData, 'labeledEdge'>;

/* ============================================================================
   NOTEBOOK AST (Abstract Syntax Tree) TYPES
   ============================================================================ */

export type NotebookBlockKind =
  | 'heading'
  | 'paragraph'
  | 'emphasized_paragraph'
  | 'info_callout'
  | 'warning_callout'
  | 'checklist_item'
  | 'image'
  | 'bullet_item'
  | 'cross_reference';

export interface NotebookBlockAST {
  id: string;
  sourceNodeId: string;
  kind: NotebookBlockKind;
  headingLevel?: 1 | 2 | 3;
  anchorId?: string;
  title?: string;
  text: string;
  imageUrl?: string;
  imageCaption?: string;
  edgeLabel?: string;
  indentLevel: number;
  bulletSubKind?: 'text' | 'idea' | 'info' | 'warning' | 'checklist' | 'image';
  targetAnchorId?: string;
}

export interface NotebookTocItem {
  id: string;
  level: 1 | 2;
  text: string;
}

export interface NotebookAST {
  projectTitle: string;
  toc: NotebookTocItem[];
  blocks: NotebookBlockAST[];
  markdown: string;
  stats: {
    totalNodes: number;
    totalEdges: number;
    chapterCount: number;
    groupCount: number;
    orphanCount: number;
    compileTimeMs: number;
  };
}

export interface CanvasExportPayload {
  schemaVersion: string;
  projectTitle: string;
  exportedAt: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export interface WorkspaceConfig {
  workspacePath: string;
  lastProjectFileName?: string;
  updatedAt: string;
}

export interface ProjectFileEntry {
  fileName: string; // e.g. "AuraRing_Gen_2.ideaflow.json"
  markdownFileName: string; // e.g. "AuraRing_Gen_2.md"
  title: string;
  updatedAt: string;
  nodeCount: number;
  edgeCount: number;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

