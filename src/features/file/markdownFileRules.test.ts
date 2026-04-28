import { describe, expect, it } from 'vitest';
import {
  MAX_MARKDOWN_BYTES,
  chooseFirstMarkdownPath,
  getMarkdownFileValidationError,
  isMarkdownFileName,
} from './markdownFileRules';

describe('markdown file rules', () => {
  it('accepts supported Markdown extensions case-insensitively', () => {
    expect(isMarkdownFileName('/tmp/README.md')).toBe(true);
    expect(isMarkdownFileName('/tmp/spec.MARKDOWN')).toBe(true);
    expect(isMarkdownFileName('/tmp/note.mdown')).toBe(true);
    expect(isMarkdownFileName('/tmp/draft.mkd')).toBe(true);
  });

  it('rejects unsupported or extensionless files', () => {
    expect(isMarkdownFileName('/tmp/plain.txt')).toBe(false);
    expect(isMarkdownFileName('/tmp/README')).toBe(false);
  });

  it('chooses the first Markdown path from a multi-file drop', () => {
    expect(chooseFirstMarkdownPath(['/tmp/image.png', '/tmp/README.md', '/tmp/next.md'])).toBe('/tmp/README.md');
    expect(chooseFirstMarkdownPath(['/tmp/image.png'])).toBeNull();
  });

  it('validates browser-dropped files before reading them', () => {
    expect(getMarkdownFileValidationError({ name: 'note.md', size: MAX_MARKDOWN_BYTES })).toBeNull();
    expect(getMarkdownFileValidationError({ name: 'note.txt', size: 12 })).toContain('Markdown');
    expect(getMarkdownFileValidationError({ name: 'huge.md', size: MAX_MARKDOWN_BYTES + 1 })).toContain('10 MB');
  });
});
