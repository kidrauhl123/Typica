import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MarkdownDocument } from './shared/types';
import { isTauriRuntime, openMarkdownFile, readBrowserMarkdownFile } from './features/file/openMarkdownFile';
import { isMarkdownFileName } from './features/file/markdownFileRules';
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
    setDropActive(false);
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
    const unlisteners: Array<() => void> = [];

    async function subscribeToNativeFileEvents() {
      const { listen } = await import('@tauri-apps/api/event');

      unlisteners.push(
        await listen<MarkdownDocument>('markdown-file-opened', (event) => {
          if (!disposed) loadDocument(event.payload);
        }),
      );

      unlisteners.push(
        await listen<string>('markdown-file-error', (event) => {
          if (!disposed) {
            setDropActive(false);
            setError(event.payload);
          }
        }),
      );

      unlisteners.push(
        await listen<boolean>('markdown-drag-active', (event) => {
          if (!disposed) setDropActive(event.payload);
        }),
      );
    }

    subscribeToNativeFileEvents().catch(showError);

    return () => {
      disposed = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [loadDocument, showError]);

  function handleBrowserDragOver(event: React.DragEvent<HTMLElement>) {
    if (!eventHasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDropActive(true);
  }

  function handleBrowserDragLeave(event: React.DragEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDropActive(false);
  }

  async function handleBrowserDrop(event: React.DragEvent<HTMLElement>) {
    if (!eventHasFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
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
            选择文件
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
        {document.isSample ? (
          <section className="welcome-panel" aria-label="打开 Markdown 文件">
            <div>
              <span className="eyebrow">开始阅读</span>
              <h2>打开一个 Markdown 文件</h2>
              <p>点击下面的按钮选择文件，也可以把 .md 文件直接拖到这个窗口。</p>
            </div>
            <div className="welcome-actions">
              <button type="button" className="primary-button welcome-primary" onClick={handleOpenFile}>
                选择 Markdown 文件
              </button>
              <span>支持 .md / .markdown / .mdown / .mkd，当前限制 10MB</span>
            </div>
          </section>
        ) : null}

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
