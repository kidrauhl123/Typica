import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, SVGProps } from 'react';
import type { MarkdownDocument } from './shared/types';
import {
  isTauriRuntime,
  openMarkdownFile,
  openRecentMarkdownFile,
  readBrowserMarkdownFile,
  refreshMarkdownFile,
  saveMarkdownFile,
  saveMarkdownFileAs,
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
import { MarkdownCodeMirrorEditor } from './features/editor/MarkdownCodeMirrorEditor';
import { sampleMarkdown } from './features/markdown/sampleMarkdown';
import { extractToc } from './features/markdown/extractToc';
import { ThemeProvider, useTheme } from './features/theme/ThemeProvider';
import { Toc } from './features/toc/Toc';
import { useActiveHeading } from './features/toc/useActiveHeading';
import { clearSearchHighlights, countSearchMatches, highlightSearchMatches, setActiveSearchMatch } from './features/search/domSearch';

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

type AppMode = 'read' | 'edit' | 'source';
type EditModePreference = 'edit' | 'source';

const DEFAULT_EDIT_MODE_STORAGE_KEY = 'typica.defaultEditMode';

function readDefaultEditMode(): EditModePreference {
  if (typeof window === 'undefined') return 'edit';
  return window.localStorage.getItem(DEFAULT_EDIT_MODE_STORAGE_KEY) === 'source' ? 'source' : 'edit';
}

function saveDefaultEditMode(mode: EditModePreference) {
  window.localStorage.setItem(DEFAULT_EDIT_MODE_STORAGE_KEY, mode);
}

type NavigationEntry = {
  document: MarkdownDocument;
  draftContent: string;
  isDirty: boolean;
  mode: AppMode;
};

function createUntitledDocument(): MarkdownDocument {
  return {
    path: null,
    fileName: 'Untitled.md',
    baseDir: null,
    content: '',
    modifiedAtMs: null,
    isSample: false,
  };
}

const DEFAULT_AUTO_REFRESH_INTERVAL_MS = 2000;

declare global {
  interface Window {
    __MARKDOWN_PREVIEW_REFRESH_INTERVAL_MS__?: number;
  }
}

type IconName = 'toc' | 'moon' | 'sun' | 'folder' | 'search' | 'edit' | 'reader' | 'back' | 'forward' | 'settings';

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
    search: (
      <>
        <circle cx="10.7" cy="10.7" r="5.9" />
        <path d="m15.1 15.1 4.1 4.1" />
      </>
    ),
    edit: (
      <>
        <path d="M4.6 19.4h14.8" />
        <path d="M6.8 15.8 15.9 6.7l2.3 2.3-9.1 9.1-3.2.9Z" />
      </>
    ),
    reader: (
      <>
        <path d="M5 5.5h9a3 3 0 0 1 3 3v10H8a3 3 0 0 0-3 3Z" />
        <path d="M9 9h4.8" />
        <path d="M9 12.5h4.8" />
      </>
    ),
    back: <path d="m15 5-7 7 7 7" />,
    forward: <path d="m9 5 7 7-7 7" />,
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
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
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...props}>
      {paths[name]}
    </svg>
  );
}

function ReaderApp() {
  const initialNavigationEntry = useMemo<NavigationEntry>(
    () => ({ document: sampleDocument, draftContent: sampleDocument.content, isDirty: false, mode: 'read' }),
    [],
  );
  const [document, setDocument] = useState<MarkdownDocument>(sampleDocument);
  const documentRef = useRef(sampleDocument);
  const [recentFiles, setRecentFiles] = useState<RecentMarkdownFile[]>(() => readRecentMarkdownFiles());
  const [tocVisible, setTocVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [topChromeHidden, setTopChromeHidden] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [defaultEditMode, setDefaultEditMode] = useState<EditModePreference>(() => readDefaultEditMode());
  const [mode, setMode] = useState<AppMode>('read');
  const modeRef = useRef<AppMode>('read');
  const [draftContent, setDraftContent] = useState(sampleDocument.content);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const draftContentRef = useRef(sampleDocument.content);
  const isDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const navigationEntriesRef = useRef<NavigationEntry[]>([initialNavigationEntry]);
  const navigationIndexRef = useRef(0);
  const [navigationState, setNavigationState] = useState({ entries: [initialNavigationEntry], index: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchCount, setSearchMatchCount] = useState(0);
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const articleRef = useRef<HTMLElement | null>(null);
  const searchMatchesRef = useRef<HTMLElement[]>([]);
  const tocJumpHideUntilRef = useRef(0);
  const { theme, toggleTheme } = useTheme();

  const readContent = isDirty ? draftContent : document.content;
  const renderedContent = mode === 'read' ? readContent : draftContent;
  const tocItems = useMemo(() => extractToc(renderedContent), [renderedContent]);
  const activeId = useActiveHeading(tocItems);
  const tocLabel = tocVisible ? '隐藏目录' : '显示目录';
  const themeLabel = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题';
  const themeIcon = theme === 'dark' ? 'sun' : 'moon';
  const canGoBack = navigationState.index > 0;
  const canGoForward = navigationState.index < navigationState.entries.length - 1;
  const canSave = isDirty || (!document.path && !document.isSample);
  const documentSubtitle = document.isSample
    ? '主页 · 可拖入 Markdown 打开'
    : document.path ?? '新建 Markdown · 尚未保存';

  const showError = useCallback((event: unknown) => {
    setError(event instanceof Error ? event.message : String(event));
  }, []);

  const publishNavigationState = useCallback((entries: NavigationEntry[], index: number) => {
    navigationEntriesRef.current = entries;
    navigationIndexRef.current = index;
    setNavigationState({ entries, index });
  }, []);

  const currentNavigationEntry = useCallback(
    (overrides: Partial<NavigationEntry> = {}): NavigationEntry => ({
      document: documentRef.current,
      draftContent: draftContentRef.current,
      isDirty: isDirtyRef.current,
      mode: modeRef.current,
      ...overrides,
    }),
    [],
  );

  const syncCurrentNavigationEntry = useCallback(
    (overrides: Partial<NavigationEntry> = {}) => {
      const entries = [...navigationEntriesRef.current];
      entries[navigationIndexRef.current] = currentNavigationEntry(overrides);
      navigationEntriesRef.current = entries;
    },
    [currentNavigationEntry],
  );

  const applyNavigationEntry = useCallback(
    (
      entry: NavigationEntry,
      options: { scrollToTop?: boolean; announceRefresh?: boolean; updateRecent?: boolean } = {},
    ) => {
      documentRef.current = entry.document;
      modeRef.current = entry.mode;
      draftContentRef.current = entry.draftContent;
      isDirtyRef.current = entry.isDirty;
      setDocument(entry.document);
      setDraftContent(entry.draftContent);
      setIsDirty(entry.isDirty);
      setMode(entry.mode);
      setSearchQuery('');
      if (options.updateRecent) setRecentFiles(addRecentMarkdownFile(entry.document));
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

  const updateDraftContent = useCallback(
    (nextContent: string) => {
      const nextDirty = nextContent !== document.content;
      draftContentRef.current = nextContent;
      isDirtyRef.current = nextDirty;
      setDraftContent(nextContent);
      setIsDirty(nextDirty);
      syncCurrentNavigationEntry({ draftContent: nextContent, isDirty: nextDirty });
    },
    [document.content, syncCurrentNavigationEntry],
  );

  const loadDocument = useCallback(
    (
      nextDocument: MarkdownDocument,
      options: { scrollToTop?: boolean; announceRefresh?: boolean; replaceHistory?: boolean } = {},
    ) => {
      const previousEntry = currentNavigationEntry();
      const nextEntry: NavigationEntry = {
        document: nextDocument,
        draftContent: nextDocument.content,
        isDirty: false,
        mode: 'read',
      };
      applyNavigationEntry(nextEntry, {
        scrollToTop: options.scrollToTop,
        announceRefresh: options.announceRefresh,
        updateRecent: true,
      });

      const entries = [...navigationEntriesRef.current];
      if (options.replaceHistory) {
        entries[navigationIndexRef.current] = nextEntry;
        publishNavigationState(entries, navigationIndexRef.current);
        return;
      }

      entries[navigationIndexRef.current] = previousEntry;
      const nextEntries = [...entries.slice(0, navigationIndexRef.current + 1), nextEntry];
      publishNavigationState(nextEntries, nextEntries.length - 1);
    },
    [applyNavigationEntry, currentNavigationEntry, publishNavigationState],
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

  const navigateHistory = useCallback(
    (direction: -1 | 1) => {
      const nextIndex = navigationIndexRef.current + direction;
      const entries = [...navigationEntriesRef.current];
      if (nextIndex < 0 || nextIndex >= entries.length) return;

      entries[navigationIndexRef.current] = currentNavigationEntry();
      const nextEntry = entries[nextIndex];
      applyNavigationEntry(nextEntry);
      publishNavigationState(entries, nextIndex);
    },
    [applyNavigationEntry, currentNavigationEntry, publishNavigationState],
  );

  const handleNewMarkdown = useCallback(() => {
    const nextEntry: NavigationEntry = {
      document: createUntitledDocument(),
      draftContent: '',
      isDirty: false,
      mode: defaultEditMode,
    };
    const entries = [...navigationEntriesRef.current];
    entries[navigationIndexRef.current] = currentNavigationEntry();
    const nextEntries = [...entries.slice(0, navigationIndexRef.current + 1), nextEntry];
    applyNavigationEntry(nextEntry);
    publishNavigationState(nextEntries, nextEntries.length - 1);
  }, [applyNavigationEntry, currentNavigationEntry, defaultEditMode, publishNavigationState]);

  const updateDefaultEditMode = useCallback((nextMode: EditModePreference) => {
    setDefaultEditMode(nextMode);
    saveDefaultEditMode(nextMode);
  }, []);

  const handleTocNavigate = useCallback(() => {
    tocJumpHideUntilRef.current = Date.now() + 900;
    setTopChromeHidden(true);
  }, []);

  const showStatus = useCallback((message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(null), 1600);
  }, []);

  const changeMode = useCallback(
    (nextMode: AppMode) => {
      modeRef.current = nextMode;
      setMode(nextMode);
      syncCurrentNavigationEntry({ mode: nextMode });
      if (nextMode !== 'read') {
        setSearchOpen(false);
        setSearchQuery('');
      }
    },
    [syncCurrentNavigationEntry],
  );

  const handleSave = useCallback(async () => {
    if (isSavingRef.current) return;
    const latestDraftContent = draftContentRef.current;
    const latestDirty = isDirtyRef.current || latestDraftContent !== document.content;
    const shouldSaveAsPathlessDraft = !document.path && !document.isSample;
    if (!latestDirty && !shouldSaveAsPathlessDraft) {
      showStatus('没有需要保存的修改');
      return;
    }
    let savedDocument: MarkdownDocument;
    isSavingRef.current = true;
    setIsSaving(true);
    setError(null);
    try {
      if (document.path && !document.isSample) {
        savedDocument = await saveMarkdownFile(document.path, latestDraftContent);
      } else if (!document.isSample) {
        savedDocument = await saveMarkdownFileAs(latestDraftContent);
      } else {
        setError('示例文档不能直接保存，请先新建或打开一个本地 Markdown 文件');
        return;
      }

      documentRef.current = savedDocument;
      draftContentRef.current = savedDocument.content;
      isDirtyRef.current = false;
      setDocument(savedDocument);
      setDraftContent(savedDocument.content);
      setIsDirty(false);
      setRecentFiles(addRecentMarkdownFile(savedDocument));
      syncCurrentNavigationEntry({ document: savedDocument, draftContent: savedDocument.content, isDirty: false });
      showStatus('已保存');
    } catch (event) {
      showError(event);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }, [document.content, document.isSample, document.path, showError, showStatus, syncCurrentNavigationEntry]);

  const navigateSearch = useCallback(
    (direction: 1 | -1) => {
      const matches = searchMatchesRef.current;
      if (matches.length === 0) return;
      const nextIndex = (activeSearchIndex + direction + matches.length) % matches.length;
      setActiveSearchIndex(nextIndex);
      setActiveSearchMatch(matches, nextIndex);
      tocJumpHideUntilRef.current = Date.now() + 900;
      setTopChromeHidden(true);
      matches[nextIndex]?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
    [activeSearchIndex],
  );

  const handleSearchKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        navigateSearch(event.shiftKey ? -1 : 1);
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setSearchOpen(false);
      }
    },
    [navigateSearch],
  );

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
    function handleGlobalKeyDown(event: KeyboardEvent) {
      const usesCommandKey = event.metaKey || event.ctrlKey;
      if (!usesCommandKey) return;

      if (event.key.toLocaleLowerCase() === 'f') {
        event.preventDefault();
        changeMode('read');
        setSearchOpen(true);
        setTopChromeHidden(false);
      }

      if (event.key.toLocaleLowerCase() === 's') {
        event.preventDefault();
        void handleSave();
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [changeMode, handleSave]);

  useEffect(() => {
    const root = articleRef.current;
    if (!root || mode !== 'read' || !searchOpen) {
      if (root) clearSearchHighlights(root);
      searchMatchesRef.current = [];
      setSearchMatchCount(0);
      setActiveSearchIndex(0);
      return;
    }

    clearSearchHighlights(root);
    const nextCount = countSearchMatches(root, searchQuery);
    searchMatchesRef.current = [];
    setSearchMatchCount(nextCount);
    setActiveSearchIndex(0);
  }, [renderedContent, mode, searchOpen, searchQuery]);

  useLayoutEffect(() => {
    const root = articleRef.current;
    if (!root || mode !== 'read' || !searchOpen) return;

    const matches = highlightSearchMatches(root, searchQuery);
    searchMatchesRef.current = matches;
    setActiveSearchMatch(matches, activeSearchIndex);

    return () => clearSearchHighlights(root);
  }, [activeSearchIndex, renderedContent, mode, searchMatchCount, searchOpen, searchQuery]);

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
    if (!isTauriRuntime() || mode !== 'read' || isDirty || document.isSample || !document.path) return;

    let disposed = false;
    const currentPath = document.path;
    const intervalId = window.setInterval(async () => {
      try {
        const refreshedDocument = await refreshMarkdownFile(currentPath, document.modifiedAtMs);
        if (!disposed && refreshedDocument) {
          loadDocument(refreshedDocument, { scrollToTop: false, announceRefresh: true, replaceHistory: true });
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
  }, [document.isSample, document.modifiedAtMs, document.path, isDirty, loadDocument, mode]);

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
          <span className="brand-mark">T</span>
          <div>
            <strong>{document.fileName}</strong>
            <span>{documentSubtitle}</span>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="icon-button history-button"
            aria-label="后退"
            title="后退"
            disabled={!canGoBack}
            onClick={() => navigateHistory(-1)}
          >
            <ChromeIcon name="back" className="chrome-icon" />
          </button>
          <button
            type="button"
            className="icon-button history-button"
            aria-label="前进"
            title="前进"
            disabled={!canGoForward}
            onClick={() => navigateHistory(1)}
          >
            <ChromeIcon name="forward" className="chrome-icon" />
          </button>
          <button
            type="button"
            className="icon-button mode-toggle"
            aria-label={mode !== 'read' ? '阅读' : '编辑'}
            title={mode !== 'read' ? '阅读模式' : '编辑模式'}
            onClick={() => {
              changeMode(modeRef.current === 'read' ? defaultEditMode : 'read');
            }}
          >
            <ChromeIcon name={mode !== 'read' ? 'reader' : 'edit'} className="chrome-icon" />
          </button>
          {mode !== 'read' ? (
            <button
              type="button"
              className={`mode-button${mode === 'source' ? ' is-active' : ''}`}
              aria-label={mode === 'source' ? '切换到实时预览编辑' : '切换到源码编辑'}
              title={mode === 'source' ? '实时预览编辑' : '源码编辑'}
              onClick={() => changeMode(modeRef.current === 'source' ? 'edit' : 'source')}
            >
              {mode === 'source' ? '实时预览' : '源码'}
            </button>
          ) : null}
          {isDirty ? <span className="dirty-indicator">未保存</span> : null}
          {mode !== 'read' ? (
            <button type="button" className="save-button" disabled={!canSave || isSaving} onClick={() => void handleSave()}>
              {isSaving ? '保存中' : '保存'}
            </button>
          ) : null}
          <button
            type="button"
            className="icon-button"
            aria-label="搜索"
            aria-pressed={searchOpen}
            title="搜索 · Cmd+F"
            onClick={() => {
              changeMode('read');
              setSearchOpen((value) => !value);
              setTopChromeHidden(false);
            }}
          >
            <ChromeIcon name="search" className="chrome-icon" />
          </button>
          <button
            type="button"
            className="icon-button"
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
          <button
            type="button"
            className="icon-button"
            aria-label="设置"
            title="设置"
            onClick={() => setSettingsOpen(true)}
          >
            <ChromeIcon name="settings" className="chrome-icon" />
          </button>
          <button type="button" className="open-file-button" onClick={handleOpenFile}>
            <ChromeIcon name="folder" className="chrome-icon" />
            <span>选择文件</span>
          </button>
        </div>
      </header>

      {settingsOpen ? (
        <section className="settings-backdrop" role="presentation" onMouseDown={() => setSettingsOpen(false)}>
          <div
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="设置"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="settings-header">
              <div>
                <span className="eyebrow">Preferences</span>
                <h2>设置</h2>
              </div>
              <button type="button" className="icon-button" aria-label="关闭设置" onClick={() => setSettingsOpen(false)}>
                ×
              </button>
            </div>
            <fieldset className="settings-fieldset">
              <legend>默认编辑模式</legend>
              <label className="settings-option">
                <input
                  type="radio"
                  name="default-edit-mode"
                  checked={defaultEditMode === 'edit'}
                  onChange={() => updateDefaultEditMode('edit')}
                />
                <span>实时预览 <strong className="beta-pill">Beta</strong></span>
              </label>
              <p className="settings-help">实时预览还在开发中，适合轻量修改；遇到点选不准或复杂 Markdown，建议切到源码模式。</p>
              <label className="settings-option">
                <input
                  type="radio"
                  name="default-edit-mode"
                  checked={defaultEditMode === 'source'}
                  onChange={() => updateDefaultEditMode('source')}
                />
                <span>源码模式</span>
              </label>
            </fieldset>
          </div>
        </section>
      ) : null}

      {searchOpen && mode === 'read' ? (
        <section className="search-popover" role="search" aria-label="当前文档搜索">
          <input
            type="search"
            aria-label="搜索当前文档"
            value={searchQuery}
            autoFocus
            placeholder="搜索当前文档…"
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          <span className="search-count">
            {searchMatchCount > 0 ? activeSearchIndex + 1 : 0} / {searchMatchCount}
          </span>
          <button type="button" aria-label="上一个搜索结果" onClick={() => navigateSearch(-1)}>
            ↑
          </button>
          <button type="button" aria-label="下一个搜索结果" onClick={() => navigateSearch(1)}>
            ↓
          </button>
          <button
            type="button"
            aria-label="关闭搜索"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
            }}
          >
            ×
          </button>
        </section>
      ) : null}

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
              <button type="button" className="secondary-button" onClick={handleNewMarkdown}>
                新建 Markdown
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

        {mode === 'source' ? (
          <section className="editor-panel" aria-label="Markdown 编辑器">
            <textarea
              aria-label="Markdown 源码"
              value={draftContent}
              spellCheck={false}
              onChange={(event) => updateDraftContent(event.target.value)}
            />
          </section>
        ) : (
          <>
            {mode === 'edit' ? (
              <MarkdownCodeMirrorEditor
                content={draftContent}
                onChange={updateDraftContent}
              />
            ) : (
              <MarkdownRenderer content={renderedContent} baseDir={document.baseDir} theme={theme} articleRef={articleRef} />
            )}
            <Toc items={tocItems} activeId={activeId} visible={tocVisible} onNavigate={handleTocNavigate} />
          </>
        )}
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
