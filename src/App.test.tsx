import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const invokeMock = vi.hoisted(() => vi.fn());

vi.mock('@tauri-apps/api/core', () => ({
  invoke: invokeMock,
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => vi.fn()),
}));

import { App } from './App';
import { addRecentMarkdownFile } from './features/file/recentMarkdownFiles';

class MockIntersectionObserver {
  observe = vi.fn();
  disconnect = vi.fn();
  unobserve = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  vi.stubGlobal('scrollTo', vi.fn());
  Element.prototype.scrollIntoView = vi.fn();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  Reflect.deleteProperty(window, '__MARKDOWN_PREVIEW_REFRESH_INTERVAL_MS__');
  invokeMock.mockReset();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('App welcome affordance', () => {
  it('shows an obvious first-run open and drop target', () => {
    render(<App />);

    expect(screen.getByRole('button', { name: '选择 Markdown 文件' })).toBeVisible();
    expect(screen.getByText(/也可以把 \.md 文件直接拖到这个窗口/)).toBeVisible();
  });

  it('keeps the top chrome compact but accessible without editor settings', () => {
    render(<App />);

    expect(screen.getByRole('button', { name: '隐藏目录' })).toBeVisible();
    expect(screen.getByRole('button', { name: '切换到深色主题' })).toBeVisible();
    expect(screen.getByRole('button', { name: '选择文件' })).toBeVisible();
    expect(screen.queryByRole('button', { name: '设置' })).not.toBeInTheDocument();
  });

  it('hides the top chrome while scrolling down and reveals it when scrolling up', () => {
    render(<App />);
    const topBar = screen.getByRole('banner');

    Object.defineProperty(window, 'scrollY', { value: 180, writable: true, configurable: true });
    fireEvent.scroll(window);
    expect(topBar).toHaveClass('is-hidden');

    Object.defineProperty(window, 'scrollY', { value: 96, writable: true, configurable: true });
    fireEvent.scroll(window);
    expect(topBar).not.toHaveClass('is-hidden');
  });

  it('hides the top chrome before jumping from the table of contents', () => {
    render(<App />);
    const topBar = screen.getByRole('banner');

    fireEvent.click(screen.getByRole('link', { name: '表格也不能廉价' }));

    expect(topBar).toHaveClass('is-hidden');
  });

  it('shows recent files on the welcome screen', () => {
    addRecentMarkdownFile({
      path: '/Users/zuiyou/notes/product-plan.md',
      fileName: 'product-plan.md',
      baseDir: '/Users/zuiyou/notes',
      content: '# Product Plan',
      isSample: false,
    });

    render(<App />);

    expect(screen.getByRole('heading', { name: '最近打开' })).toBeVisible();
    expect(screen.getByText('product-plan.md')).toBeVisible();
    expect(screen.getByText('/Users/zuiyou/notes')).toBeVisible();
  });

  it('opens a new Markdown draft directly in source edit mode', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '新建 Markdown' }));

    expect(await screen.findByRole('textbox', { name: 'Markdown 源码' })).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Markdown 编辑器' })).not.toBeInTheDocument();
    expect(document.querySelector('.cm-editor')).toBeNull();
    expect(screen.queryByText(/实时预览/)).not.toBeInTheDocument();
  });

  it('navigates back to the welcome page and forward to the opened document', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string) => {
      if (command === 'open_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/history.md',
          fileName: 'history.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# History Document\n\nOpened from the home page.',
          modifiedAtMs: 10,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    expect(screen.getByRole('button', { name: '后退' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '前进' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '选择 Markdown 文件' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '选择文件' }));

    expect(await screen.findByRole('heading', { name: 'History Document' })).toBeVisible();
    expect(screen.getByText('Opened from the home page.')).toBeVisible();
    expect(screen.getByRole('button', { name: '后退' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '前进' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '后退' }));

    expect(await screen.findByRole('button', { name: '选择 Markdown 文件' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'History Document' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '后退' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '前进' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: '前进' }));

    expect(await screen.findByRole('heading', { name: 'History Document' })).toBeVisible();
    expect(screen.getByRole('button', { name: '后退' })).toBeEnabled();
  });

  it('starts a new blank Markdown draft and saves source text through Save As', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string, args?: Record<string, unknown>) => {
      if (command === 'save_markdown_file_as') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/untitled.md',
          fileName: 'untitled.md',
          baseDir: '/Users/zuiyou/notes',
          content: args?.content,
          modifiedAtMs: 20,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '新建 Markdown' }));

    const sourceEditor = await screen.findByRole('textbox', { name: 'Markdown 源码' });
    fireEvent.change(sourceEditor, { target: { value: '# Fresh Note\n\nStart here.' } });

    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());
    fireEvent.keyDown(window, { key: 's', metaKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('save_markdown_file_as', {
        content: '# Fresh Note\n\nStart here.',
      }),
    );
    expect(await screen.findByText('已保存')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '阅读' }));
    expect(await screen.findByRole('heading', { name: 'Fresh Note' })).toBeVisible();
  });

  it('can Save As an untouched blank new Markdown draft', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string, args?: Record<string, unknown>) => {
      if (command === 'save_markdown_file_as') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/blank.md',
          fileName: 'blank.md',
          baseDir: '/Users/zuiyou/notes',
          content: args?.content,
          modifiedAtMs: 21,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '新建 Markdown' }));
    expect(await screen.findByRole('textbox', { name: 'Markdown 源码' })).toBeVisible();

    fireEvent.keyDown(window, { key: 's', metaKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('save_markdown_file_as', {
        content: '',
      }),
    );
    expect(await screen.findByText('已保存')).toBeVisible();
  });

  it('reopens a recent file through the native safe-read command', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    addRecentMarkdownFile({
      path: '/Users/zuiyou/notes/product-plan.md',
      fileName: 'product-plan.md',
      baseDir: '/Users/zuiyou/notes',
      content: '# Product Plan',
      isSample: false,
    });
    invokeMock.mockImplementation((command: string) => {
      if (command === 'open_recent_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/product-plan.md',
          fileName: 'product-plan.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# Product Plan\n\nReopened from recent files.',
          modifiedAtMs: 1,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    fireEvent.click(screen.getByText('product-plan.md').closest('button')!);

    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('open_recent_markdown_file', { path: '/Users/zuiyou/notes/product-plan.md' }));
    expect(await screen.findByRole('heading', { name: 'Product Plan' })).toBeVisible();
    expect(screen.getByText('Reopened from recent files.')).toBeVisible();
  });

  it('opens current-document search with Cmd+F, highlights matches, and jumps through results', async () => {
    render(<App />);

    fireEvent.keyDown(window, { key: 'f', metaKey: true });
    const searchBox = screen.getByRole('searchbox', { name: '搜索当前文档' });
    fireEvent.change(searchBox, { target: { value: '表格' } });

    await waitFor(() => expect(document.querySelectorAll('mark.search-match').length).toBeGreaterThan(0));
    expect(screen.getByText(/1 \/ \d+/)).toBeVisible();

    fireEvent.keyDown(searchBox, { key: 'Enter' });

    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(screen.getByRole('banner')).toHaveClass('is-hidden');
  });

  it('previews unsaved source edits when switching back to read mode', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string) => {
      if (command === 'take_pending_opened_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/source-edit.md',
          fileName: 'source-edit.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# Saved title\n\nOriginal paragraph.',
          modifiedAtMs: 100,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    expect(await screen.findByText('Original paragraph.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const sourceEditor = await screen.findByRole('textbox', { name: 'Markdown 源码' });
    fireEvent.change(sourceEditor, { target: { value: '# Unsaved title\n\nUnsaved preview paragraph.' } });
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());

    fireEvent.click(screen.getByRole('button', { name: '阅读' }));

    expect(await screen.findByRole('heading', { name: 'Unsaved title' })).toBeVisible();
    expect(screen.getByText('Unsaved preview paragraph.')).toBeVisible();
    expect(screen.queryByText('Original paragraph.')).not.toBeInTheDocument();
    expect(screen.getByText('未保存')).toBeVisible();
  });

  it('uses one source textarea in edit mode and saves the full draft with Cmd+S', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string, args?: Record<string, unknown>) => {
      if (command === 'take_pending_opened_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/editable.md',
          fileName: 'editable.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# Editable\n\nBefore save.\n\n| Feature | Status |\n| --- | --- |\n| Source edit | Plain |',
          modifiedAtMs: 100,
          isSample: false,
        });
      }
      if (command === 'save_markdown_file') {
        return Promise.resolve({
          path: args?.path,
          fileName: 'editable.md',
          baseDir: '/Users/zuiyou/notes',
          content: args?.content,
          modifiedAtMs: 200,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    expect(await screen.findByText('Before save.')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const sourceEditor = await screen.findByRole('textbox', { name: 'Markdown 源码' });
    expect(document.querySelectorAll('.cm-editor')).toHaveLength(0);
    expect(screen.queryByRole('textbox', { name: 'Markdown 编辑器' })).not.toBeInTheDocument();

    fireEvent.change(sourceEditor, {
      target: {
        value: '# Editable\n\nBefore save.\n\n| Feature | Status |\n| --- | --- |\n| Source edit | Plain |\nAdded from source.',
      },
    });

    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());

    fireEvent.keyDown(window, { key: 's', metaKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('save_markdown_file', {
        path: '/Users/zuiyou/notes/editable.md',
        content: '# Editable\n\nBefore save.\n\n| Feature | Status |\n| --- | --- |\n| Source edit | Plain |\nAdded from source.',
      }),
    );
    expect(await screen.findByText('已保存')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '阅读' }));
    expect(await screen.findByText('Added from source.')).toBeVisible();
    expect(screen.getByRole('table')).toBeVisible();
  });

  it('auto-refreshes the current native document when the source file changes', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    window.__MARKDOWN_PREVIEW_REFRESH_INTERVAL_MS__ = 20;
    invokeMock.mockImplementation((command: string) => {
      if (command === 'take_pending_opened_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/live.md',
          fileName: 'live.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# Live Draft\n\nBefore edit.',
          modifiedAtMs: 100,
          isSample: false,
        });
      }
      if (command === 'refresh_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/live.md',
          fileName: 'live.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# Live Draft\n\nAfter external edit.',
          modifiedAtMs: 200,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    expect(await screen.findByText('Before edit.')).toBeVisible();

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('refresh_markdown_file', {
        path: '/Users/zuiyou/notes/live.md',
        knownModifiedAtMs: 100,
      }),
    );
    expect(await screen.findByText('After external edit.')).toBeVisible();
    expect(screen.getByText('文件已自动刷新')).toBeVisible();
  });
});
