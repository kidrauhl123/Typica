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

  it('keeps the top chrome compact but accessible', () => {
    render(<App />);

    expect(screen.getByRole('button', { name: '隐藏目录' })).toBeVisible();
    expect(screen.getByRole('button', { name: '切换到深色主题' })).toBeVisible();
    expect(screen.getByRole('button', { name: '选择文件' })).toBeVisible();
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

  it('uses Obsidian-like live preview editing by default and saves edited blocks with Cmd+S', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string, args?: Record<string, unknown>) => {
      if (command === 'take_pending_opened_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/editable.md',
          fileName: 'editable.md',
          baseDir: '/Users/zuiyou/notes',
          content: '# Editable\n\nBefore save.\n\n| Feature | Status |\n| --- | --- |\n| Live Preview | Rendered |',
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

    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Markdown 源码' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Before save.'));
    const blockEditor = screen.getByRole('textbox', { name: /编辑段落块/ });
    expect(blockEditor).toHaveValue('Before save.');
    fireEvent.change(blockEditor, { target: { value: 'After **live** save.' } });

    expect(screen.getByText('未保存')).toBeVisible();

    fireEvent.keyDown(window, { key: 's', metaKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('save_markdown_file', {
        path: '/Users/zuiyou/notes/editable.md',
        content: '# Editable\n\nAfter **live** save.\n\n| Feature | Status |\n| --- | --- |\n| Live Preview | Rendered |',
      }),
    );
    expect(await screen.findByText('已保存')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '阅读' }));
    expect(await screen.findByText('After', { exact: false })).toBeVisible();
    expect(screen.getByText('live')).toBeVisible();
    expect(screen.getByRole('table')).toBeVisible();
  });

  it('keeps the toolbar to one stable read/edit toggle without source/settings chrome or active circles', async () => {
    const { container } = render(<App />);

    const editToggle = screen.getByRole('button', { name: '编辑' });
    expect(editToggle).toHaveClass('mode-toggle');
    expect(editToggle).not.toHaveClass('is-active');
    expect(container.querySelector('.top-actions .is-active')).toBeNull();
    expect(screen.queryByRole('button', { name: '源码' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '编辑设置' })).not.toBeInTheDocument();

    fireEvent.click(editToggle);

    const readToggle = screen.getByRole('button', { name: '阅读' });
    expect(readToggle).toHaveClass('mode-toggle');
    expect(readToggle).not.toHaveClass('is-active');
    expect(container.querySelector('.top-actions .is-active')).toBeNull();
    expect(screen.queryByRole('button', { name: '源码' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '编辑设置' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Markdown 源码' })).not.toBeInTheDocument();
  });

  it('keeps active heading and paragraph editors visually close to preview typography and lets Enter create a visible new line', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));
    fireEvent.click(screen.getByRole('heading', { name: 'MarkdownPreview' }));

    expect(screen.getByText('#')).toHaveClass('heading-source-marker');
    const headingEditor = screen.getByRole('textbox', { name: '编辑标题文本' });
    expect(headingEditor).toHaveClass('heading-text-editor', 'is-heading-level-1');
    fireEvent.keyDown(headingEditor, { key: 'Enter' });
    expect((headingEditor as HTMLTextAreaElement).value.endsWith('\n')).toBe(true);

    fireEvent.keyDown(headingEditor, { key: 'Escape' });
    fireEvent.click(screen.getByText(/这是一个/));

    const paragraphEditor = screen.getByRole('textbox', { name: '编辑段落块' });
    expect(paragraphEditor).toHaveClass('prose-block-editor');
    fireEvent.keyDown(paragraphEditor, { key: 'Enter' });
    expect((paragraphEditor as HTMLTextAreaElement).value.endsWith('\n')).toBe(true);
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
