import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SVGProps } from 'react';
import type { MarkdownDocument } from './shared/types';
import {
  isTauriRuntime,
  openMarkdownFile,
  openRecentMarkdownFile,
  readBrowserMarkdownFile,
  refreshMarkdownFile,
  takePendingOpenedMarkdownFile,
} from './features/file/openMarkdownFile';
import {
  addRecentMarkdownFile,
  readRecentMarkdownFiles,
  removeRecentMarkdownFile,
  type RecentMarkdownFile,
} from './features/file/recentMarkdownFiles';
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
  modifiedAtMs: null,
  isSample: true,
};

function eventHasFiles(event: React.DragEvent<HTMLElement>) {
  return Array.from(event.dataTransfer.types).includes('Files');
}

function firstMarkdownFile(files: FileList) {
  return Array.from(files).find((file) => isMarkdownFileName(file.name)) ?? null;
}

const DEFAULT_AUTO_REFRESH_INTERVAL_MS = 2000;

declare global {
  interface Window {
    __MARKDOWN_PREVIEW_REFRESH_INTERVAL_MS__?: number;
  }
}

type IconName = 'toc' | 'moon' | 'sun' | 'folder';

function ChromeIcon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  const paths: Record<IconName, ReactNode> = {
    toc: (
      <>
        <path d="M5 6.5h14" />
        <path d="M5 12h14" />
        <path d="M5 17.5h9" />
      </>
    ),
    moon: <path d="M18.4 14.2A7.3 7.3 0 0 1 9.8 5.6a6.9 6.9 0 1 0 8.6 8.6Z" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="3.6" />
        <path d="M12 2.8v2" />
        <path d="M12 19.2v2" />
        <path d="m4.9 4.9 1.4 1.4" />
        <path d="m17.7 17.7 1.4 1.4" />
        <path d="M2.8 12h2" />
        <path d="M19.2 12h2" />
        <path d="m4.9 19.1 1.4-1.4" />
        <path d="m17.7 6.3 1.4-1.4" />
      </>
    ),
    folder: (
      <>
        <path d="M3.8 7.5a2 2 0 0 1 2-2h4.1l1.8 2h6.5a2 2 0 0 1 2 2v7.2a2 2 0 0 1-2 2H5.8a2 2 0 0 1-2-2Z" />
        <path d="M4 10h16" />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...props}>
      {paths[name]}
    </svg>
  );
}

function ReaderApp() {
  const [document, setDocument] = useState<MarkdownDocument>(sampleDocument);
  const [recentFiles, setRecentFiles] = useState<RecentMarkdownFile[]>(() => readRecentMarkdownFiles());
  const [tocVisible, setTocVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [topChromeHidden, setTopChromeHidden] = useState(false);
  const tocJumpHideUntilRef = useRef(0);
  const { theme, toggleTheme } = useTheme();

  const tocItems = useMemo(() => extractToc(document.content), [document.content]);
  const activeId = useActiveHeading(tocItems);
  const tocLabel = tocVisible ? '隐藏目录' : '显示目录';
  const themeLabel = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题';
  const themeIcon = theme === 'dark' ? 'sun' : 'moon';

  const showError = useCallback((event: unknown) => {
    setError(event instanceof Error ? event.message : String(event));
  }, []);

  const loadDocument = useCallback(
    (
      nextDocument: MarkdownDocument,
      options: { scrollToTop?: boolean; announceRefresh?: boolean } = {},
    ) => {
      setDocument(nextDocument);
      setRecentFiles(addRecentMarkdownFile(nextDocument));
      setError(null);
      setDropActive(false);

      if (options.announceRefresh) {
        setStatusMessage('文件已自动刷新');
        window.setTimeout(() => setStatusMessage(null), 1600);
      } else {
        setStatusMessage(null);
      }

      if (options.scrollToTop ?? true) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [],
  );

  async function handleOpenFile() {
    setError(null);
    try {
      const nextDocument = await openMarkdownFile();
      if (nextDocument) loadDocument(nextDocument);
    } catch (event) {
      showError(event);
    }
  }

  async function handleOpenRecentFile(recentFile: RecentMarkdownFile) {
    setError(null);
    try {
      loadDocument(await openRecentMarkdownFile(recentFile.path));
    } catch (event) {
      setRecentFiles(removeRecentMarkdownFile(recentFile.path));
      const message = event instanceof Error ? event.message : String(event);
      setError(`无法重新打开 ${recentFile.fileName}：${message}。已从最近列表移除。`);
    }
  }

  function handleRemoveRecentFile(recentFile: RecentMarkdownFile) {
    setRecentFiles(removeRecentMarkdownFile(recentFile.path));
  }

  const handleTocNavigate = useCallback(() => {
    tocJumpHideUntilRef.current = Date.now() + 900;
    setTopChromeHidden(true);
  }, []);

  useEffect(() => {
    let previousY = window.scrollY;

    function handleScroll() {
      const nextY = window.scrollY;
      const delta = nextY - previousY;
      previousY = nextY;

      if (Date.now() < tocJumpHideUntilRef.current) {
        setTopChromeHidden(true);
        return;
      }

      if (nextY <= 12) {
        setTopChromeHidden(false);
        return;
      }

      if (delta > 8) {
        setTopChromeHidden(true);
        return;
      }

      if (delta < -8) {
        setTopChromeHidden(false);
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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

      const pendingDocument = await takePendingOpenedMarkdownFile();
      if (!disposed && pendingDocument) loadDocument(pendingDocument);
    }

    subscribeToNativeFileEvents().catch(showError);

    return () => {
      disposed = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [loadDocument, showError]);

  useEffect(() => {
    if (!isTauriRuntime() || document.isSample || !document.path) return;

    let disposed = false;
    const currentPath = document.path;
    const intervalId = window.setInterval(async () => {
      try {
        const refreshedDocument = await refreshMarkdownFile(currentPath, document.modifiedAtMs);
        if (!disposed && refreshedDocument) {
          loadDocument(refreshedDocument, { scrollToTop: false, announceRefresh: true });
        }
      } catch (event) {
        if (!disposed) {
          const message = event instanceof Error ? event.message : String(event);
          setError(`文件自动刷新失败：${message}`);
        }
      }
    }, window.__MARKDOWN_PREVIEW_REFRESH_INTERVAL_MS__ ?? DEFAULT_AUTO_REFRESH_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
    };
  }, [document.isSample, document.modifiedAtMs, document.path, loadDocument]);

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
      <header className={topChromeHidden ? 'top-bar is-hidden' : 'top-bar'} onFocusCapture={() => setTopChromeHidden(false)}>
        <div className="brand-block">
          <span className="brand-mark">M</span>
          <div>
            <strong>{document.fileName}</strong>
            <span>{document.isSample ? '示例文档 · 可拖入 Markdown 打开' : document.path ?? '本地文件'}</span>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className={`icon-button${tocVisible ? ' is-active' : ''}`}
            aria-label={tocLabel}
            aria-pressed={tocVisible}
            title={tocLabel}
            onClick={() => setTocVisible((value) => !value)}
          >
            <ChromeIcon name="toc" className="chrome-icon" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={themeLabel}
            title={themeLabel}
            onClick={toggleTheme}
          >
            <ChromeIcon name={themeIcon} className="chrome-icon" />
          </button>
          <button type="button" className="open-file-button" onClick={handleOpenFile}>
            <ChromeIcon name="folder" className="chrome-icon" />
            <span>选择文件</span>
          </button>
        </div>
      </header>

      {error ? <div className="error-toast">{error}</div> : null}
      {statusMessage ? (
        <div className="status-toast" aria-live="polite">
          {statusMessage}
        </div>
      ) : null}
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

        {document.isSample && recentFiles.length > 0 ? (
          <section className="recent-files-panel" aria-labelledby="recent-files-title">
            <div className="recent-files-heading">
              <span className="eyebrow">继续阅读</span>
              <h2 id="recent-files-title">最近打开</h2>
            </div>
            <ul className="recent-files-list">
              {recentFiles.map((recentFile) => (
                <li key={recentFile.path} className="recent-file-item">
                  <button type="button" className="recent-file-button" onClick={() => handleOpenRecentFile(recentFile)}>
                    <strong>{recentFile.fileName}</strong>
                    <span>{recentFile.baseDir || recentFile.path}</span>
                  </button>
                  <button
                    type="button"
                    className="recent-file-remove"
                    aria-label={`从最近打开中移除 ${recentFile.fileName}`}
                    title="移除"
                    onClick={() => handleRemoveRecentFile(recentFile)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <MarkdownRenderer content={document.content} baseDir={document.baseDir} theme={theme} />
        <Toc items={tocItems} activeId={activeId} visible={tocVisible} onNavigate={handleTocNavigate} />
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
