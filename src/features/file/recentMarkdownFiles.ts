import type { MarkdownDocument } from '../../shared/types';

export type RecentMarkdownFile = {
  path: string;
  fileName: string;
  baseDir: string;
  openedAt: number;
};

const RECENT_MARKDOWN_FILES_KEY = 'markdown-preview:recent-files';
const MAX_RECENT_MARKDOWN_FILES = 8;

function storageAvailable() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function isRecentMarkdownFile(value: unknown): value is RecentMarkdownFile {
  if (!value || typeof value !== 'object') return false;

  const candidate = value as Partial<RecentMarkdownFile>;
  return (
    typeof candidate.path === 'string' &&
    candidate.path.length > 0 &&
    typeof candidate.fileName === 'string' &&
    candidate.fileName.length > 0 &&
    typeof candidate.baseDir === 'string' &&
    typeof candidate.openedAt === 'number' &&
    Number.isFinite(candidate.openedAt)
  );
}

export function readRecentMarkdownFiles(): RecentMarkdownFile[] {
  if (!storageAvailable()) return [];

  try {
    const rawValue = window.localStorage.getItem(RECENT_MARKDOWN_FILES_KEY);
    if (!rawValue) return [];

    const parsedValue: unknown = JSON.parse(rawValue);
    if (!Array.isArray(parsedValue)) return [];

    return parsedValue.filter(isRecentMarkdownFile).slice(0, MAX_RECENT_MARKDOWN_FILES);
  } catch {
    return [];
  }
}

function writeRecentMarkdownFiles(recentFiles: RecentMarkdownFile[]) {
  if (!storageAvailable()) return;

  window.localStorage.setItem(RECENT_MARKDOWN_FILES_KEY, JSON.stringify(recentFiles));
}

export function addRecentMarkdownFile(document: MarkdownDocument): RecentMarkdownFile[] {
  if (document.isSample || !document.path) return readRecentMarkdownFiles();

  const nextRecentFile: RecentMarkdownFile = {
    path: document.path,
    fileName: document.fileName,
    baseDir: document.baseDir ?? '',
    openedAt: Date.now(),
  };

  const recentFiles = [
    nextRecentFile,
    ...readRecentMarkdownFiles().filter((recentFile) => recentFile.path !== nextRecentFile.path),
  ].slice(0, MAX_RECENT_MARKDOWN_FILES);

  writeRecentMarkdownFiles(recentFiles);
  return recentFiles;
}

export function removeRecentMarkdownFile(path: string): RecentMarkdownFile[] {
  const recentFiles = readRecentMarkdownFiles().filter((recentFile) => recentFile.path !== path);
  writeRecentMarkdownFiles(recentFiles);
  return recentFiles;
}

export function clearRecentMarkdownFiles() {
  if (!storageAvailable()) return;

  window.localStorage.removeItem(RECENT_MARKDOWN_FILES_KEY);
}
