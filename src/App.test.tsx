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
