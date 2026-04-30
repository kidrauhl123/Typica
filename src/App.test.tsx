import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { undo, redo } from '@codemirror/commands';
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


  it('opens settings to choose default edit mode and labels live preview as beta', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '设置' }));

    expect(await screen.findByRole('dialog', { name: '设置' })).toBeVisible();
    expect(screen.getByText('默认编辑模式')).toBeVisible();
    expect(screen.getByRole('radio', { name: '实时预览 Beta' })).toBeChecked();
    expect(screen.getByText(/实时预览还在开发中/)).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: '源码模式' }));
    expect(screen.getByRole('radio', { name: '源码模式' })).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: '关闭设置' }));
    fireEvent.click(screen.getByRole('button', { name: '新建 Markdown' }));

    expect(await screen.findByRole('textbox', { name: 'Markdown 源码' })).toBeVisible();
    expect(localStorage.getItem('typica.defaultEditMode')).toBe('source');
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

  it('starts a new blank Markdown draft from the welcome screen and saves it through Save As', async () => {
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

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number } };
        dispatch(spec: { changes: { from: number; to?: number; insert: string } }): void;
      };
    }) | null;
    editorRoot!.__markdownCodeMirrorView!.dispatch({
      changes: { from: 0, insert: '# Fresh Note\n\nStart here.' },
    });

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

  it('exposes a source editing escape hatch when live preview targeting is too indirect', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '新建 Markdown' }));
    expect(await screen.findByRole('textbox', { name: 'Markdown 编辑器' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '切换到源码编辑' }));
    const sourceEditor = await screen.findByRole('textbox', { name: 'Markdown 源码' });
    expect(sourceEditor).toBeVisible();

    fireEvent.change(sourceEditor, { target: { value: '# Raw Draft\n\nPrecise source edit.' } });
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());

    fireEvent.click(screen.getByRole('button', { name: '切换到实时预览编辑' }));
    const livePreviewEditor = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = livePreviewEditor.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { toString(): string } };
      };
    }) | null;
    expect(editorRoot!.__markdownCodeMirrorView!.state.doc.toString()).toBe('# Raw Draft\n\nPrecise source edit.');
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
    expect(await screen.findByRole('textbox', { name: 'Markdown 编辑器' })).toBeVisible();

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

  it('previews unsaved CodeMirror edits when switching back to read mode', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string) => {
      if (command === 'take_pending_opened_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/live-preview.md',
          fileName: 'live-preview.md',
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

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number } };
        dispatch(spec: { changes: { from: number; to?: number; insert: string } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '# Unsaved title\n\nUnsaved preview paragraph.',
      },
    });
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());

    fireEvent.click(screen.getByRole('button', { name: '阅读' }));

    expect(await screen.findByRole('heading', { name: 'Unsaved title' })).toBeVisible();
    expect(screen.getByText('Unsaved preview paragraph.')).toBeVisible();
    expect(screen.queryByText('Original paragraph.')).not.toBeInTheDocument();
    expect(screen.getByText('未保存')).toBeVisible();
  });

  it('uses one continuous CodeMirror editor in edit mode and saves the full draft with Cmd+S', async () => {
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

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    expect(document.querySelectorAll('.cm-editor')).toHaveLength(1);
    expect(document.querySelector('.cm-md-heading-1')).toHaveTextContent('# Editable');
    expect(screen.queryByRole('textbox', { name: /编辑.*块/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Markdown 源码' })).not.toBeInTheDocument();

    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; toString(): string } };
        dispatch(spec: { changes: { from: number; insert: string } }): void;
      };
    }) | null;
    expect(editorRoot?.__markdownCodeMirrorView).toBeDefined();
    const view = editorRoot!.__markdownCodeMirrorView!;
    view.dispatch({ changes: { from: view.state.doc.length, insert: '\nAdded from CodeMirror.' } });

    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());

    fireEvent.keyDown(window, { key: 's', metaKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('save_markdown_file', {
        path: '/Users/zuiyou/notes/editable.md',
        content: '# Editable\n\nBefore save.\n\n| Feature | Status |\n| --- | --- |\n| Live Preview | Rendered |\nAdded from CodeMirror.',
      }),
    );
    expect(await screen.findByText('已保存')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '阅读' }));
    expect(await screen.findByText('Added from CodeMirror.')).toBeVisible();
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

  it('uses CodeMirror for fluid heading-to-body editing instead of block textareas', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    expect(editorContent).toHaveClass('cm-content');
    expect(document.querySelectorAll('.cm-editor')).toHaveLength(1);
    expect(document.querySelector('.cm-md-heading-1')).toHaveTextContent('# Typica');
    expect(screen.queryByRole('textbox', { name: '编辑标题文本' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '编辑段落块' })).not.toBeInTheDocument();

    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: {
          doc: {
            length: number;
            toString(): string;
            line(number: number): { from: number; to: number; text: string };
          };
        };
        dispatch(spec: { changes?: { from: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    expect(editorRoot?.__markdownCodeMirrorView).toBeDefined();
    const view = editorRoot!.__markdownCodeMirrorView!;
    view.dispatch({ changes: { from: 0, insert: 'Inserted line\n' } });

    expect(view.state.doc.toString().startsWith('Inserted line\n# Typica')).toBe(true);
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());
  });

  it('marks the active CodeMirror line and Markdown line kinds for Live Preview styling', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: {
          doc: {
            length: number;
            line(number: number): { from: number; to: number; text: string };
          };
        };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('# Typica');
    expect(document.querySelector('.cm-md-heading-marker')).toHaveTextContent('#');

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '# Demo\n> Quote\n- List item\n```ts\nconst ok = true\n```\n| A | B |\n| - | - |\nText paragraph',
      },
    });

    await waitFor(() => expect(document.querySelector('.cm-md-table')).toHaveTextContent('| A | B |'));
    expect(document.querySelector('.cm-md-blockquote')).toHaveTextContent('> Quote');
    expect(document.querySelector('.cm-md-list')).toHaveTextContent('- List item');
    expect(document.querySelector('.cm-md-code-fence')).toHaveTextContent('```ts');

    const paragraphLine = view.state.doc.line(9);
    view.dispatch({ selection: { anchor: paragraphLine.from } });

    await waitFor(() => {
      expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('Text paragraph');
    });
    expect(document.querySelector('.cm-md-heading-1')).not.toHaveClass('cm-md-active-line');
  });

  it('collapses inactive list markers while preserving active list marker editing', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number; text: string } } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '- First item\n  - Nested item\n1. Ordered item\nPlain paragraph',
      },
    });

    const paragraphLine = view.state.doc.line(4);
    view.dispatch({ selection: { anchor: paragraphLine.from } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('Plain paragraph'));
    expect(document.querySelectorAll('.cm-md-list-marker')).toHaveLength(3);
    expect(document.querySelectorAll('.cm-md-list-marker.cm-md-inactive-marker')).toHaveLength(3);
    expect(document.querySelectorAll('.cm-md-list-preview-bullet')).toHaveLength(3);
    expect(document.querySelectorAll('.cm-md-list-marker.cm-md-list-level-1')).toHaveLength(2);
    expect(document.querySelectorAll('.cm-md-list-marker.cm-md-list-level-2')).toHaveLength(1);

    const nestedLine = view.state.doc.line(2);
    view.dispatch({ selection: { anchor: nestedLine.from + nestedLine.text.indexOf('-') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line .cm-md-list-marker')).toHaveClass('cm-md-active-marker'));
    expect(document.querySelectorAll('.cm-md-list-marker.cm-md-inactive-marker')).toHaveLength(2);
  });

  it('edits rendered Markdown table cells and row/column controls directly like Obsidian', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number; text: string }; toString(): string } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '| Name | Role |\n| --- | --- |\n| Ada | Engineer |\n| Lin | Designer |\n\nPlain paragraph',
      },
    });

    const paragraphLine = view.state.doc.line(6);
    view.dispatch({ selection: { anchor: paragraphLine.from } });

    const adaCell = await screen.findByRole('textbox', { name: '编辑表格第 1 行第 1 列' });
    expect(document.querySelectorAll('.cm-md-table-preview')).toHaveLength(1);
    fireEvent.input(adaCell, { target: { value: 'Grace' } });

    await waitFor(() => expect(view.state.doc.toString()).toContain('| Grace | Engineer |'));
    expect(screen.getByText('未保存')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '添加表格行' }));
    await waitFor(() => expect(view.state.doc.toString()).toContain('|  |  |'));

    fireEvent.click(screen.getByRole('button', { name: '添加表格列' }));
    await waitFor(() => expect(view.state.doc.toString()).toContain('| Name | Role |  |'));

    fireEvent.click(screen.getByRole('button', { name: '删除表格列' }));
    await waitFor(() => expect(view.state.doc.toString()).toContain('| Name | Role |'));
  });

  it('supports rendered table keyboard navigation and targeted row or column deletion', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number }; toString(): string } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '| Name | Role | Team |\n| --- | --- | --- |\n| Ada | Engineer | Core |\n| Lin | Designer | UX |\n\nPlain paragraph',
      },
    });
    view.dispatch({ selection: { anchor: view.state.doc.line(6).from } });

    const firstCell = await screen.findByRole('textbox', { name: '编辑表格第 1 行第 1 列' });
    const secondCell = screen.getByRole('textbox', { name: '编辑表格第 1 行第 2 列' });
    firstCell.focus();
    fireEvent.keyDown(firstCell, { key: 'Tab' });
    expect(secondCell).toHaveFocus();

    fireEvent.keyDown(secondCell, { key: 'Tab', shiftKey: true });
    expect(firstCell).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('textbox', { name: '编辑表格第 2 行第 3 列' }), { key: 'Enter' });
    await waitFor(() => expect(view.state.doc.toString()).toContain('|  |  |  |'));

    fireEvent.click(screen.getByRole('button', { name: '删除表格第 2 行' }));
    await waitFor(() => expect(view.state.doc.toString()).not.toContain('| Lin | Designer | UX |'));

    fireEvent.click(screen.getByRole('button', { name: '删除表格第 2 列' }));
    await waitFor(() => {
      expect(view.state.doc.toString()).toContain('| Name | Team |');
      expect(view.state.doc.toString()).not.toContain('| Name | Role | Team |');
    });
  });

  it('treats fenced code as one Live Preview block that collapses outside the cursor block', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number; text: string } } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '# Code Demo\n\n```ts\nconst ok = true\nconsole.log(ok)\n```\n\nPlain paragraph',
      },
    });

    const paragraphLine = view.state.doc.line(8);
    view.dispatch({ selection: { anchor: paragraphLine.from } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('Plain paragraph'));
    expect(document.querySelectorAll('.cm-md-code-block')).toHaveLength(4);
    expect(document.querySelectorAll('.cm-md-code-block-inactive')).toHaveLength(4);
    expect(document.querySelectorAll('.cm-md-code-fence-marker.cm-md-code-block-inactive')).toHaveLength(2);
    expect(document.querySelectorAll('.cm-md-code-block-body.cm-md-code-block-inactive')).toHaveLength(2);

    const codeLine = view.state.doc.line(4);
    view.dispatch({ selection: { anchor: codeLine.from + codeLine.text.indexOf('ok') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('const ok = true'));
    expect(document.querySelectorAll('.cm-md-code-block-active')).toHaveLength(4);
    expect(document.querySelectorAll('.cm-md-code-block-inactive')).toHaveLength(0);
  });

  it('adds inline Live Preview decorations for emphasis, code, and links', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number; text: string } } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: 'Inline **bold text** and *italic text* with `code value` plus [a link](https://example.com).',
      },
    });

    await waitFor(() => expect(document.querySelector('.cm-md-strong')).toHaveTextContent('bold text'));
    expect(document.querySelector('.cm-md-emphasis')).toHaveTextContent('italic text');
    expect(document.querySelector('.cm-md-inline-code')).toHaveTextContent('code value');
    expect(document.querySelector('.cm-md-link-text')).toHaveTextContent('a link');
    expect(document.querySelector('.cm-md-link-destination')).toHaveTextContent('https://example.com');
    expect(document.querySelectorAll('.cm-md-inline-marker').length).toBeGreaterThanOrEqual(8);

    const inlineLine = view.state.doc.line(1);
    view.dispatch({ selection: { anchor: inlineLine.from + inlineLine.text.indexOf('bold') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line .cm-md-strong')).toHaveTextContent('bold text'));
  });

  it('soft-hides Markdown syntax markers unless the cursor is inside that exact Markdown range', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number; text: string } } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '# Heading\nInline **bold text** with [a link](https://example.com).\nSecond paragraph',
      },
    });

    const secondParagraph = view.state.doc.line(3);
    view.dispatch({ selection: { anchor: secondParagraph.from } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('Second paragraph'));
    expect(document.querySelector('.cm-md-heading-marker')).toHaveClass('cm-md-inactive-marker');
    expect(document.querySelector('.cm-md-inline-marker')).toHaveClass('cm-md-inactive-marker');
    expect(document.querySelector('.cm-md-link-destination')).toHaveClass('cm-md-inactive-destination');
    expect(document.querySelector('.cm-md-active-line .cm-md-inline-marker')).toBeNull();

    const inlineLine = view.state.doc.line(2);
    view.dispatch({ selection: { anchor: inlineLine.from + inlineLine.text.indexOf('Inline') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('Inline **bold text** with [a link](https://example.com).'));
    expect(document.querySelector('.cm-md-active-line .cm-md-strong')).toHaveTextContent('bold text');
    expect(document.querySelector('.cm-md-active-line .cm-md-inline-marker')).toHaveClass('cm-md-inactive-marker');
    expect(document.querySelector('.cm-md-active-line .cm-md-link-destination')).toHaveClass('cm-md-inactive-destination');

    view.dispatch({ selection: { anchor: inlineLine.from + inlineLine.text.indexOf('bold') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line .cm-md-inline-marker')).toHaveClass('cm-md-active-marker'));
    expect(document.querySelector('.cm-md-active-line .cm-md-link-destination')).toHaveClass('cm-md-inactive-destination');

    view.dispatch({ selection: { anchor: inlineLine.from + inlineLine.text.indexOf('a link') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line .cm-md-link-destination')).toHaveClass('cm-md-active-destination'));
    expect(document.querySelector('.cm-md-active-line .cm-md-link-destination')).not.toHaveClass('cm-md-inactive-destination');
  });

  it('adds task, strikethrough, and inactive image Live Preview decorations', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: { doc: { length: number; line(number: number): { from: number; text: string } } };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert:
          '- [ ] Draft task\n- [x] Done task with ~~deleted note~~\n![Diagram](https://example.com/diagram.png)\nPlain paragraph',
      },
    });

    const plainLine = view.state.doc.line(4);
    view.dispatch({ selection: { anchor: plainLine.from } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line')).toHaveTextContent('Plain paragraph'));
    expect(document.querySelector('.cm-md-inline-marker.cm-md-task-marker.cm-md-task-unchecked')).toHaveTextContent('[ ]');
    expect(document.querySelector('.cm-md-inline-marker.cm-md-task-marker.cm-md-task-checked')).toHaveTextContent('[x]');
    expect(document.querySelectorAll('.cm-md-inline-marker.cm-md-task-marker.cm-md-inactive-marker')).toHaveLength(2);
    expect(document.querySelector('.cm-md-strikethrough')).toHaveTextContent('deleted note');
    expect(document.querySelectorAll('.cm-md-strikethrough-marker')).toHaveLength(2);

    const imagePreview = document.querySelector<HTMLImageElement>('img.cm-md-image-preview');
    expect(imagePreview).toBeTruthy();
    expect(imagePreview?.getAttribute('alt')).toBe('Diagram');
    expect(imagePreview?.getAttribute('src')).toBe('https://example.com/diagram.png');
    expect(document.querySelector('.cm-md-image-alt')).toHaveTextContent('Diagram');
    expect(document.querySelector('.cm-md-image-destination')).toHaveTextContent('https://example.com/diagram.png');
    expect(document.querySelector('.cm-md-image-destination')).toHaveClass('cm-md-inactive-destination');

    const imageLine = view.state.doc.line(3);
    view.dispatch({ selection: { anchor: imageLine.from + imageLine.text.indexOf('Diagram') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line .cm-md-image-destination')).toHaveClass('cm-md-active-destination'));
    expect(document.querySelector('img.cm-md-image-preview')).toBeNull();
  });

  it('renders inactive task markers as clickable checkbox widgets that update Markdown text', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: {
          doc: {
            length: number;
            toString(): string;
            line(number: number): { from: number; text: string };
          };
        };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '- [ ] Draft task\n- [x] Done task\nPlain paragraph',
      },
    });

    const plainLine = view.state.doc.line(3);
    view.dispatch({ selection: { anchor: plainLine.from } });
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());

    const draftCheckbox = await screen.findByRole('checkbox', { name: 'Draft task' });
    expect(draftCheckbox).toHaveClass('cm-md-task-checkbox');
    expect(draftCheckbox).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: 'Done task' })).toHaveAttribute('aria-checked', 'true');

    draftCheckbox.click();

    await waitFor(() => expect(view.state.doc.toString()).toContain('- [x] Draft task'));
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Draft task' })).toHaveAttribute('aria-checked', 'true'));

    const firstLine = view.state.doc.line(1);
    view.dispatch({ selection: { anchor: firstLine.from + firstLine.text.indexOf('Draft') } });

    await waitFor(() => expect(document.querySelector('.cm-md-active-line .cm-md-task-marker')).toHaveTextContent('[x]'));
    expect(screen.queryByRole('checkbox', { name: 'Draft task' })).not.toBeInTheDocument();
  });

  it('toggles inactive task checkbox widgets from the keyboard', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: {
          doc: {
            length: number;
            toString(): string;
            line(number: number): { from: number; text: string };
          };
        };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '- [ ] Draft task\n- [x] Done task\nPlain paragraph',
      },
    });

    const plainLine = view.state.doc.line(3);
    view.dispatch({ selection: { anchor: plainLine.from } });

    const draftCheckbox = await screen.findByRole('checkbox', { name: 'Draft task' });
    draftCheckbox.focus();
    expect(draftCheckbox).toHaveFocus();

    fireEvent.keyDown(draftCheckbox, { key: ' ', code: 'Space' });

    await waitFor(() => expect(view.state.doc.toString()).toContain('- [x] Draft task'));
    await waitFor(() => expect(screen.getByText('未保存')).toBeVisible());
    await waitFor(() => expect(editorContent).toHaveFocus());
  });

  it('keeps task checkbox toggles in CodeMirror undo and redo history', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: {
          doc: {
            length: number;
            toString(): string;
            line(number: number): { from: number; text: string };
          };
        };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '- [ ] Draft task\n- [x] Done task\nPlain paragraph',
      },
    });

    const plainLine = view.state.doc.line(3);
    view.dispatch({ selection: { anchor: plainLine.from } });
    const draftCheckbox = await screen.findByRole('checkbox', { name: 'Draft task' });
    draftCheckbox.click();

    await waitFor(() => expect(view.state.doc.toString()).toContain('- [x] Draft task'));
    expect(undo(view)).toBe(true);
    await waitFor(() => expect(view.state.doc.toString()).toContain('- [ ] Draft task'));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Draft task' })).toHaveAttribute('aria-checked', 'false'));

    expect(redo(view)).toBe(true);
    await waitFor(() => expect(view.state.doc.toString()).toContain('- [x] Draft task'));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Draft task' })).toHaveAttribute('aria-checked', 'true'));
  });

  it('saves the latest checkbox toggle even when Cmd+S follows the click immediately', async () => {
    (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation((command: string, args?: Record<string, unknown>) => {
      if (command === 'take_pending_opened_markdown_file') {
        return Promise.resolve({
          path: '/Users/zuiyou/notes/tasks.md',
          fileName: 'tasks.md',
          baseDir: '/Users/zuiyou/notes',
          content: '- [ ] Draft task\n- [x] Done task\n\nPlain paragraph',
          modifiedAtMs: 100,
          isSample: false,
        });
      }
      if (command === 'save_markdown_file') {
        return Promise.resolve({
          path: args?.path,
          fileName: 'tasks.md',
          baseDir: '/Users/zuiyou/notes',
          content: args?.content,
          modifiedAtMs: 200,
          isSample: false,
        });
      }
      return Promise.resolve(null);
    });

    render(<App />);
    expect(await screen.findByText('Plain paragraph')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '编辑' }));

    const editorContent = await screen.findByRole('textbox', { name: 'Markdown 编辑器' });
    const editorRoot = editorContent.closest('.cm-editor') as (HTMLElement & {
      __markdownCodeMirrorView?: {
        state: {
          doc: {
            length: number;
            toString(): string;
            line(number: number): { from: number; text: string };
          };
        };
        dispatch(spec: { changes?: { from: number; to?: number; insert: string }; selection?: { anchor: number } }): void;
      };
    }) | null;
    const view = editorRoot!.__markdownCodeMirrorView!;
    const plainLine = view.state.doc.line(4);
    view.dispatch({ selection: { anchor: plainLine.from } });

    const draftCheckbox = await screen.findByRole('checkbox', { name: 'Draft task' });
    draftCheckbox.click();
    fireEvent.keyDown(window, { key: 's', metaKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith('save_markdown_file', {
        path: '/Users/zuiyou/notes/tasks.md',
        content: '- [x] Draft task\n- [x] Done task\n\nPlain paragraph',
      }),
    );
    expect(view.state.doc.toString()).toContain('- [x] Draft task');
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
