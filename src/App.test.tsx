import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

class MockIntersectionObserver {
  observe = vi.fn();
  disconnect = vi.fn();
  unobserve = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
});

afterEach(() => {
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
});
