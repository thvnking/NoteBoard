import { convertFileSrc } from '@tauri-apps/api/core';
import { appConfigDir, documentDir, join } from '@tauri-apps/api/path';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import {
  BaseDirectory,
  exists,
  mkdir,
  readDir,
  readTextFile,
  remove,
  rename,
  writeFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs';
import { openPath } from '@tauri-apps/plugin-opener';
import type {
  CanvasEdge,
  CanvasExportPayload,
  CanvasNode,
  ProjectFileEntry,
  WorkspaceConfig,
} from '../types/canvas';

const CONFIG_FILE_NAME = 'config.json';
const DEFAULT_WORKSPACE_FOLDER = 'IdeaFlow_Workspace';
const ASSETS_FOLDER = 'assets';
const IDEAFLOW_EXT = '.ideaflow.json';

// Browser fallback localStorage keys
const WEB_STORAGE_PREFIX = 'ideaflow_engine_desktop_fallback_v1';
const WEB_CONFIG_KEY = `${WEB_STORAGE_PREFIX}_config`;
const WEB_PROJECTS_KEY = `${WEB_STORAGE_PREFIX}_projects`;

interface WebStoredProject {
  fileName: string;
  title: string;
  updatedAt: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  markdown: string;
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window || '__TAURI__' in window;
}

export function sanitizeFileBaseName(title: string): string {
  const cleaned = title
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return cleaned.slice(0, 64) || `Ban_Ve_${Date.now()}`;
}

export function toMarkdownFileName(ideaflowFileName: string): string {
  if (ideaflowFileName.endsWith(IDEAFLOW_EXT)) {
    return ideaflowFileName.slice(0, -IDEAFLOW_EXT.length) + '.md';
  }
  return ideaflowFileName.replace(/\.json$/i, '') + '.md';
}

function joinWithWorkspaceSeparator(workspacePath: string, relativePath: string): string {
  const usesBackslash = workspacePath.includes('\\');
  const sep = usesBackslash ? '\\' : '/';
  const trimmedBase = workspacePath.replace(/[\\/]+$/, '');
  const cleanRel = relativePath
    .replace(/^\.[\\/]/, '')
    .replace(/[\\/]+/g, sep);
  return `${trimmedBase}${sep}${cleanRel}`;
}

/**
 * Resolves `./assets/...` relative paths to Tauri asset:// URLs in desktop mode,
 * or returns URL/dataURI unchanged in browser mode.
 */
export function resolveCanvasImageSrc(
  imageUrl: string,
  workspacePath: string | null
): string {
  if (!imageUrl) return '';
  if (
    imageUrl.startsWith('data:') ||
    imageUrl.startsWith('http://') ||
    imageUrl.startsWith('https://') ||
    imageUrl.startsWith('blob:') ||
    imageUrl.startsWith('asset:')
  ) {
    return imageUrl;
  }

  // Built-in app static sample assets (e.g. /src/assets/images/...)
  if (imageUrl.startsWith('/src/assets/') || imageUrl.startsWith('/assets/')) {
    return imageUrl;
  }

  // Relative workspace asset (e.g. ./assets/image_123.png)
  if (
    (imageUrl.startsWith('./assets/') || imageUrl.startsWith('assets/')) &&
    workspacePath &&
    isTauriRuntime()
  ) {
    const absPath = joinWithWorkspaceSeparator(workspacePath, imageUrl);
    return convertFileSrc(absPath);
  }

  return imageUrl;
}

/* ============================================================================
   WORKSPACE CONFIGURATION (config.json in AppConfigDir)
   ============================================================================ */

export async function getWorkspaceConfig(): Promise<WorkspaceConfig | null> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(WEB_CONFIG_KEY);
      if (raw) return JSON.parse(raw) as WorkspaceConfig;
    } catch {
      return null;
    }
    return null;
  }

  try {
    const cfgExists = await exists(CONFIG_FILE_NAME, {
      baseDir: BaseDirectory.AppConfig,
    });
    if (!cfgExists) return null;

    const raw = await readTextFile(CONFIG_FILE_NAME, {
      baseDir: BaseDirectory.AppConfig,
    });
    const parsed = JSON.parse(raw) as WorkspaceConfig;
    if (!parsed.workspacePath) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveWorkspaceConfig(config: WorkspaceConfig): Promise<void> {
  if (!isTauriRuntime()) {
    localStorage.setItem(WEB_CONFIG_KEY, JSON.stringify(config));
    return;
  }

  const cfgDir = await appConfigDir();
  const dirExists = await exists(cfgDir);
  if (!dirExists) {
    await mkdir(cfgDir, { recursive: true });
  }

  await writeTextFile(CONFIG_FILE_NAME, JSON.stringify(config, null, 2), {
    baseDir: BaseDirectory.AppConfig,
  });
}

export async function ensureWorkspaceStructure(workspacePath: string): Promise<void> {
  if (!isTauriRuntime()) return;

  const wsExists = await exists(workspacePath);
  if (!wsExists) {
    await mkdir(workspacePath, { recursive: true });
  }

  const assetsPath = await join(workspacePath, ASSETS_FOLDER);
  const assetsExists = await exists(assetsPath);
  if (!assetsExists) {
    await mkdir(assetsPath, { recursive: true });
  }
}

export async function createDefaultWorkspace(): Promise<WorkspaceConfig> {
  if (!isTauriRuntime()) {
    const webConfig: WorkspaceConfig = {
      workspacePath: 'Browser/IdeaFlow_Workspace',
      updatedAt: new Date().toISOString(),
    };
    await saveWorkspaceConfig(webConfig);
    return webConfig;
  }

  const docsDir = await documentDir();
  const defaultPath = await join(docsDir, DEFAULT_WORKSPACE_FOLDER);
  await ensureWorkspaceStructure(defaultPath);

  const config: WorkspaceConfig = {
    workspacePath: defaultPath,
    updatedAt: new Date().toISOString(),
  };
  await saveWorkspaceConfig(config);
  return config;
}

export async function pickWorkspaceDirectory(): Promise<WorkspaceConfig | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  const selected = await openDialog({
    directory: true,
    multiple: false,
    title: 'Chọn thư mục lưu trữ dự án IdeaFlow Engine',
  });

  if (!selected || typeof selected !== 'string') {
    return null;
  }

  await ensureWorkspaceStructure(selected);
  const current = await getWorkspaceConfig();
  const nextConfig: WorkspaceConfig = {
    workspacePath: selected,
    lastProjectFileName: current?.lastProjectFileName,
    updatedAt: new Date().toISOString(),
  };
  await saveWorkspaceConfig(nextConfig);
  return nextConfig;
}

export async function openWorkspaceInFileExplorer(workspacePath: string): Promise<void> {
  if (!isTauriRuntime() || !workspacePath) return;
  await openPath(workspacePath);
}

/* ============================================================================
   BROWSER FALLBACK STORE HELPERS
   ============================================================================ */

function readWebProjects(): Record<string, WebStoredProject> {
  try {
    const raw = localStorage.getItem(WEB_PROJECTS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, WebStoredProject>;
  } catch {
    // ignore
  }
  return {};
}

function writeWebProjects(map: Record<string, WebStoredProject>): void {
  try {
    localStorage.setItem(WEB_PROJECTS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

/* ============================================================================
   PROJECT CRUD (.ideaflow.json + .md) & ASSETS
   ============================================================================ */

export async function listWorkspaceProjects(
  workspacePath: string
): Promise<ProjectFileEntry[]> {
  if (!isTauriRuntime()) {
    const map = readWebProjects();
    return Object.values(map)
      .map((p) => ({
        fileName: p.fileName,
        markdownFileName: toMarkdownFileName(p.fileName),
        title: p.title,
        updatedAt: p.updatedAt,
        nodeCount: p.nodes.length,
        edgeCount: p.edges.length,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  await ensureWorkspaceStructure(workspacePath);
  const entries = await readDir(workspacePath);
  const projectFiles = entries.filter(
    (entry) => entry.isFile && entry.name.endsWith(IDEAFLOW_EXT)
  );

  const results: ProjectFileEntry[] = [];
  for (const entry of projectFiles) {
    try {
      const fullPath = await join(workspacePath, entry.name);
      const raw = await readTextFile(fullPath);
      const parsed = JSON.parse(raw) as Partial<CanvasExportPayload>;
      results.push({
        fileName: entry.name,
        markdownFileName: toMarkdownFileName(entry.name),
        title:
          parsed.projectTitle?.trim() ||
          entry.name.slice(0, -IDEAFLOW_EXT.length).replace(/_/g, ' '),
        updatedAt: parsed.exportedAt || new Date().toISOString(),
        nodeCount: Array.isArray(parsed.nodes) ? parsed.nodes.length : 0,
        edgeCount: Array.isArray(parsed.edges) ? parsed.edges.length : 0,
      });
    } catch {
      results.push({
        fileName: entry.name,
        markdownFileName: toMarkdownFileName(entry.name),
        title: entry.name.slice(0, -IDEAFLOW_EXT.length),
        updatedAt: new Date().toISOString(),
        nodeCount: 0,
        edgeCount: 0,
      });
    }
  }

  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function loadProjectFromWorkspace(
  workspacePath: string,
  fileName: string
): Promise<{ projectTitle: string; nodes: CanvasNode[]; edges: CanvasEdge[] }> {
  if (!isTauriRuntime()) {
    const map = readWebProjects();
    const found = map[fileName];
    if (!found) {
      throw new Error(`Không tìm thấy dự án "${fileName}".`);
    }
    return {
      projectTitle: found.title,
      nodes: found.nodes,
      edges: found.edges,
    };
  }

  const fullPath = await join(workspacePath, fileName);
  const raw = await readTextFile(fullPath);
  const parsed = JSON.parse(raw) as Partial<CanvasExportPayload>;
  return {
    projectTitle:
      parsed.projectTitle?.trim() ||
      fileName.slice(0, -IDEAFLOW_EXT.length).replace(/_/g, ' '),
    nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
    edges: Array.isArray(parsed.edges) ? parsed.edges : [],
  };
}

export async function saveProjectToWorkspace(
  workspacePath: string,
  fileName: string,
  projectTitle: string,
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  compiledMarkdown: string
): Promise<void> {
  const updatedAt = new Date().toISOString();

  if (!isTauriRuntime()) {
    const map = readWebProjects();
    map[fileName] = {
      fileName,
      title: projectTitle,
      updatedAt,
      nodes,
      edges,
      markdown: compiledMarkdown,
    };
    writeWebProjects(map);
    return;
  }

  await ensureWorkspaceStructure(workspacePath);

  const jsonPayload: CanvasExportPayload = {
    schemaVersion: '1.0',
    projectTitle,
    exportedAt: updatedAt,
    nodes,
    edges,
  };

  const jsonPath = await join(workspacePath, fileName);
  const mdPath = await join(workspacePath, toMarkdownFileName(fileName));

  await Promise.all([
    writeTextFile(jsonPath, JSON.stringify(jsonPayload, null, 2)),
    writeTextFile(mdPath, compiledMarkdown),
  ]);
}

export async function createProjectInWorkspace(
  workspacePath: string,
  title: string,
  initialNodes: CanvasNode[] = [],
  initialEdges: CanvasEdge[] = [],
  initialMarkdown = ''
): Promise<ProjectFileEntry> {
  const existing = await listWorkspaceProjects(workspacePath);
  const existingNames = new Set(existing.map((p) => p.fileName.toLowerCase()));

  const base = sanitizeFileBaseName(title);
  let candidate = `${base}${IDEAFLOW_EXT}`;
  let counter = 2;
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${base}_${counter}${IDEAFLOW_EXT}`;
    counter += 1;
  }

  await saveProjectToWorkspace(
    workspacePath,
    candidate,
    title,
    initialNodes,
    initialEdges,
    initialMarkdown
  );

  return {
    fileName: candidate,
    markdownFileName: toMarkdownFileName(candidate),
    title,
    updatedAt: new Date().toISOString(),
    nodeCount: initialNodes.length,
    edgeCount: initialEdges.length,
  };
}

export async function renameProjectInWorkspace(
  workspacePath: string,
  oldFileName: string,
  newTitle: string,
  currentNodes: CanvasNode[],
  currentEdges: CanvasEdge[],
  compiledMarkdown: string
): Promise<ProjectFileEntry> {
  const existing = await listWorkspaceProjects(workspacePath);
  const existingNames = new Set(
    existing
      .filter((p) => p.fileName !== oldFileName)
      .map((p) => p.fileName.toLowerCase())
  );

  const base = sanitizeFileBaseName(newTitle);
  let newFileName = `${base}${IDEAFLOW_EXT}`;
  let counter = 2;
  while (existingNames.has(newFileName.toLowerCase())) {
    newFileName = `${base}_${counter}${IDEAFLOW_EXT}`;
    counter += 1;
  }

  if (!isTauriRuntime()) {
    const map = readWebProjects();
    delete map[oldFileName];
    map[newFileName] = {
      fileName: newFileName,
      title: newTitle,
      updatedAt: new Date().toISOString(),
      nodes: currentNodes,
      edges: currentEdges,
      markdown: compiledMarkdown,
    };
    writeWebProjects(map);
  } else {
    if (oldFileName !== newFileName) {
      const oldJsonPath = await join(workspacePath, oldFileName);
      const newJsonPath = await join(workspacePath, newFileName);
      if (await exists(oldJsonPath)) {
        await rename(oldJsonPath, newJsonPath);
      }

      const oldMdPath = await join(workspacePath, toMarkdownFileName(oldFileName));
      const newMdPath = await join(workspacePath, toMarkdownFileName(newFileName));
      if (await exists(oldMdPath)) {
        await rename(oldMdPath, newMdPath);
      }
    }

    await saveProjectToWorkspace(
      workspacePath,
      newFileName,
      newTitle,
      currentNodes,
      currentEdges,
      compiledMarkdown
    );
  }

  return {
    fileName: newFileName,
    markdownFileName: toMarkdownFileName(newFileName),
    title: newTitle,
    updatedAt: new Date().toISOString(),
    nodeCount: currentNodes.length,
    edgeCount: currentEdges.length,
  };
}

export async function deleteProjectFromWorkspace(
  workspacePath: string,
  fileName: string
): Promise<void> {
  if (!isTauriRuntime()) {
    const map = readWebProjects();
    delete map[fileName];
    writeWebProjects(map);
    return;
  }

  const jsonPath = await join(workspacePath, fileName);
  const mdPath = await join(workspacePath, toMarkdownFileName(fileName));

  if (await exists(jsonPath)) {
    await remove(jsonPath);
  }
  if (await exists(mdPath)) {
    await remove(mdPath);
  }
}

/* ============================================================================
   IMAGE ASSET STORAGE (NO GIANT BASE64 IN JSON WHEN RUNNING IN TAURI)
   ============================================================================ */

async function compressImageForWebFallback(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Định dạng tệp không hợp lệ.'));
        return;
      }

      const img = new window.Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const maxDimension = 1200;
        let { width, height } = img;
        if (width <= maxDimension && height <= maxDimension) {
          resolve(result);
          return;
        }
        const scale = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export async function saveImageAssetToWorkspace(
  workspacePath: string | null,
  file: File
): Promise<{ storedPath: string; fileName: string }> {
  if (!isTauriRuntime() || !workspacePath) {
    const dataUrl = await compressImageForWebFallback(file);
    return { storedPath: dataUrl, fileName: file.name };
  }

  await ensureWorkspaceStructure(workspacePath);

  const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
  const baseName = sanitizeFileBaseName(file.name.replace(/\.[^.]+$/, ''));
  const assetFileName = `${baseName}_${Date.now()}.${ext}`;

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const absAssetPath = await join(workspacePath, ASSETS_FOLDER, assetFileName);
  await writeFile(absAssetPath, bytes);

  return {
    storedPath: `./${ASSETS_FOLDER}/${assetFileName}`,
    fileName: assetFileName,
  };
}
