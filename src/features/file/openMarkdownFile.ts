import { invoke } from '@tauri-apps/api/core';
import type { MarkdownDocument } from '../../shared/types';
import { getMarkdownFileValidationError, isMarkdownFileName } from './markdownFileRules';

export function isTauriRuntime() {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function readBrowserMarkdownFile(file: File): Promise<MarkdownDocument> {
  const validationError = getMarkdownFileValidationError(file);
  if (validationError) throw new Error(validationError);

  const content = await file.text();
  return {
    path: null,
    fileName: file.name,
    baseDir: null,
    content,
    modifiedAtMs: null,
    isSample: false,
  };
}

function openBrowserMarkdownFile(): Promise<MarkdownDocument | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.mdown,.mkd,text/markdown,text/plain';
    input.style.display = 'none';

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);

      try {
        resolve(await readBrowserMarkdownFile(file));
      } catch (error) {
        reject(error);
      }
    });

    document.body.appendChild(input);
    input.click();
  });
}

export async function openMarkdownFile(): Promise<MarkdownDocument | null> {
  if (!isTauriRuntime()) return openBrowserMarkdownFile();

  return invoke<MarkdownDocument | null>('open_markdown_file');
}

export async function takePendingOpenedMarkdownFile(): Promise<MarkdownDocument | null> {
  if (!isTauriRuntime()) return null;

  return invoke<MarkdownDocument | null>('take_pending_opened_markdown_file');
}

export async function openRecentMarkdownFile(path: string): Promise<MarkdownDocument> {
  if (!isTauriRuntime()) {
    throw new Error('最近文件只能在桌面 App 中重新打开');
  }

  return invoke<MarkdownDocument>('open_recent_markdown_file', { path });
}

export async function refreshMarkdownFile(path: string, knownModifiedAtMs: number | null | undefined): Promise<MarkdownDocument | null> {
  if (!isTauriRuntime()) return null;

  return invoke<MarkdownDocument | null>('refresh_markdown_file', { path, knownModifiedAtMs: knownModifiedAtMs ?? null });
}

export async function saveMarkdownFile(path: string, content: string): Promise<MarkdownDocument> {
  if (!isTauriRuntime()) {
    throw new Error('保存只能在桌面 App 中使用');
  }

  return invoke<MarkdownDocument>('save_markdown_file', { path, content });
}

export async function saveMarkdownFileAs(content: string): Promise<MarkdownDocument> {
  if (!isTauriRuntime()) {
    throw new Error('另存为只能在桌面 App 中使用');
  }

  return invoke<MarkdownDocument>('save_markdown_file_as', { content });
}

export async function openDroppedMarkdownPath(path: string): Promise<MarkdownDocument> {
  if (!isMarkdownFileName(path)) {
    throw new Error('请拖入 .md、.markdown、.mdown 或 .mkd Markdown 文件');
  }

  return invoke<MarkdownDocument>('open_dropped_markdown_file', { path });
}
