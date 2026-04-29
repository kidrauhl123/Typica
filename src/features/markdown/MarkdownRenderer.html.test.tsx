import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MarkdownContent } from './MarkdownRenderer';

function renderMarkdown(content: string) {
  render(<MarkdownContent content={content} baseDir={null} theme="light" />);
}

afterEach(() => {
  cleanup();
});

describe('Markdown raw HTML compatibility', () => {
  it('renders common Obsidian-style inline and block HTML elements', () => {
    renderMarkdown([
      'Before<br>After',
      '',
      '<details><summary>展开更多</summary><p>隐藏内容</p></details>',
      '',
      '<div align="center"><kbd>⌘K</kbd><sup>1</sup><sub>n</sub></div>',
      '',
      '<hr>',
    ].join('\n'));

    const firstParagraph = document.querySelector('p');
    expect(firstParagraph).toHaveTextContent('BeforeAfter');
    expect(firstParagraph?.querySelector('br')).toBeInTheDocument();
    expect(screen.getByText('展开更多')).toBeInTheDocument();
    expect(screen.getByText('隐藏内容')).toBeInTheDocument();
    expect(screen.getByText('⌘K').tagName).toBe('KBD');
    expect(screen.getByText('1').tagName).toBe('SUP');
    expect(screen.getByText('n').tagName).toBe('SUB');
    expect(screen.getByText('⌘K').closest('div')).toHaveAttribute('align', 'center');
    expect(document.querySelector('hr')).toBeInTheDocument();
  });

  it('sanitizes dangerous raw HTML while preserving safe Markdown rendering', () => {
    renderMarkdown([
      '<img src="x" alt="safe image" onerror="alert(1)">',
      '<script>alert(1)</script>',
      '<span style="color:red">colored text</span>',
      '',
      '[safe link](https://example.com)',
      '',
      '[bad link](javascript:alert(1))',
    ].join('\n'));

    const image = screen.getByAltText('safe image');
    expect(image).toBeInTheDocument();
    expect(image).not.toHaveAttribute('onerror');
    expect(screen.queryByText('alert(1)')).not.toBeInTheDocument();
    expect(screen.getByText('colored text')).not.toHaveAttribute('style');
    expect(screen.getByRole('link', { name: 'safe link' })).toHaveAttribute('href', 'https://example.com');
    expect(screen.queryByRole('link', { name: 'bad link' })).not.toBeInTheDocument();
  });
});
