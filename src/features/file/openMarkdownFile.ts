import { invoke } from '@tauri-apps/api/core';
import type { MarkdownDocument } from '../../shared/types';

function isTauriRuntime() {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function openBrowserMarkdownFile(): Promise<MarkdownDocument | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.mdown,text/markdown,text/plain';
    input.style.display = 'none';

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);

      const content = await file.text();
      resolve({
        path: null,
        fileName: file.name,
        baseDir: null,
        content,
        isSample: false,
      });
    });

    document.body.appendChild(input);
    input.click();
  });
}

export async function openMarkdownFile(): Promise<MarkdownDocument | null> {
  if (!isTauriRuntime()) return openBrowserMarkdownFile();

  return invoke<MarkdownDocument | null>('open_markdown_file');
}
