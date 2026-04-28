import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MarkdownDocument } from './shared/types';
import {
  isTauriRuntime,
  openDroppedMarkdownPath,
  openMarkdownFile,
  readBrowserMarkdownFile,
} from './features/file/openMarkdownFile';
import { chooseFirstMarkdownPath, isMarkdownFileName } from './features/file/markdownFileRules';
import { MarkdownRenderer } from './features/markdown/MarkdownRenderer';
import { sampleMarkdown } from './features/markdown/sampleMarkdown';
import { extractToc } from './features/markdown/extractToc';
import { ThemeProvider, useTheme } from './features/theme/ThemeProvider';
import { Toc } from './features/toc/Toc';
import { useActiveHeading } from './features/toc/useActiveHeading';

const sampleDocument: MarkdownDocument = {
  path: null,
  fileName: 'Welcome.md',
  baseDir: null,
  content: sampleMarkdown,
  isSample: true,
};

type NativeDragDropPayload =
  | { type: 'enter'; paths: string[] }
  | { type: 'over' }
  | { type: 'drop'; paths: string[] }
  | { type: 'leave' };

type NativeDragDropEvent = {
  payload: NativeDragDropPayload;
};

function eventHasFiles(event: React.DragEvent<HTMLElement>) {
  return Array.from(event.dataTransfer.types).includes('Files');
}

function firstMarkdownFile(files: FileList) {
  return Array.from(files).find((file) => isMarkdownFileName(file.name)) ?? null;
}

function ReaderApp() {
  const [document, setDocument] = useState<MarkdownDocument>(sampleDocument);
  const [tocVisible, setTocVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const tocItems = useMemo(() => extractToc(document.content), [document.content]);
  const activeId = useActiveHeading(tocItems);

  const showError = useCallback((event: unknown) => {
    setError(event instanceof Error ? event.message : String(event));
  }, []);

  const loadDocument = useCallback((nextDocument: MarkdownDocument) => {
    setDocument(nextDocument);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  async function handleOpenFile() {
    setError(null);
    try {
      const nextDocument = await openMarkdownFile();
      if (nextDocument) loadDocument(nextDocument);
    } catch (event) {
      showError(event);
    }
  }

  useEffect(() => {
    if (!isTauriRuntime()) return;

    let disposed = false;
    let unlisten: (() => void) | undefined;

    async function subscribeToNativeDrops() {
      const { getCurrentWebview } = await import('@tauri-apps/api/webview');
      unlisten = await getCurrentWebview().onDragDropEvent(async (event: NativeDragDropEvent) => {
        if (disposed) return;

        if (event.payload.type === 'enter' || event.payload.type === 'over') {
          setDropActive(true);
          return;
        }

        if (event.payload.type === 'leave') {
          setDropActive(false);
          return;
        }

        if (event.payload.type === 'drop') {
          setDropActive(false);
          const markdownPath = chooseFirstMarkdownPath(event.payload.paths);
          if (!markdownPath) {
            setError('请拖入 .md、.markdown、.mdown 或 .mkd Markdown 文件');
            return;
          }

          try {
            loadDocument(await openDroppedMarkdownPath(markdownPath));
          } catch (error) {
            showError(error);
          }
        }
      });
    }

    subscribeToNativeDrops().catch(showError);

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [loadDocument, showError]);

  function handleBrowserDragOver(event: React.DragEvent<HTMLElement>) {
    if (isTauriRuntime() || !eventHasFiles(event)) return;
    event.preventDefault();
    setDropActive(true);
  }

  function handleBrowserDragLeave(event: React.DragEvent<HTMLElement>) {
    if (isTauriRuntime()) return;
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDropActive(false);
  }

  async function handleBrowserDrop(event: React.DragEvent<HTMLElement>) {
    if (isTauriRuntime()) return;
    event.preventDefault();
    setDropActive(false);

    const file = firstMarkdownFile(event.dataTransfer.files);
    if (!file) {
      setError('请拖入 .md、.markdown、.mdown 或 .mkd Markdown 文件');
      return;
    }

    try {
      loadDocument(await readBrowserMarkdownFile(file));
    } catch (error) {
      showError(error);
    }
  }

  return (
    <div
      className={`app-shell${dropActive ? ' is-drop-active' : ''}`}
      onDragOver={handleBrowserDragOver}
      onDragLeave={handleBrowserDragLeave}
      onDrop={handleBrowserDrop}
    >
      <header className="top-bar">
        <div className="brand-block">
          <span className="brand-mark">M</span>
          <div>
            <strong>{document.fileName}</strong>
            <span>{document.isSample ? '示例文档 · 可拖入 Markdown 打开' : document.path ?? '本地文件'}</span>
          </div>
        </div>

        <div className="top-actions">
          <button type="button" className="ghost-button" onClick={() => setTocVisible((value) => !value)}>
            {tocVisible ? '隐藏目录' : '显示目录'}
          </button>
          <button type="button" className="ghost-button" onClick={toggleTheme}>
            {theme === 'dark' ? '浅色' : '深色'}
          </button>
          <button type="button" className="primary-button" onClick={handleOpenFile}>
            打开 Markdown
          </button>
        </div>
      </header>

      {error ? <div className="error-toast">{error}</div> : null}
      {dropActive ? (
        <div className="drop-overlay" aria-live="polite">
          <div className="drop-card">
            <strong>松开以打开 Markdown</strong>
            <span>支持 .md、.markdown、.mdown、.mkd</span>
          </div>
        </div>
      ) : null}

      <main className="reader-layout">
        <MarkdownRenderer content={document.content} baseDir={document.baseDir} theme={theme} />
        <Toc items={tocItems} activeId={activeId} visible={tocVisible} />
      </main>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ReaderApp />
    </ThemeProvider>
  );
}
