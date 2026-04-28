import { beforeEach, describe, expect, it } from 'vitest';
import type { MarkdownDocument } from '../../shared/types';
import {
  addRecentMarkdownFile,
  clearRecentMarkdownFiles,
  readRecentMarkdownFiles,
  removeRecentMarkdownFile,
} from './recentMarkdownFiles';

function documentFor(path: string, fileName = path.split('/').at(-1) ?? 'Untitled.md'): MarkdownDocument {
  return {
    path,
    fileName,
    baseDir: path.split('/').slice(0, -1).join('/'),
    content: '# Test',
    isSample: false,
  };
}

describe('recent markdown files', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores real opened markdown documents newest first', () => {
    addRecentMarkdownFile(documentFor('/Users/zuiyou/notes/first.md'));
    addRecentMarkdownFile(documentFor('/Users/zuiyou/notes/second.md'));

    expect(readRecentMarkdownFiles()).toEqual([
      expect.objectContaining({ path: '/Users/zuiyou/notes/second.md', fileName: 'second.md', baseDir: '/Users/zuiyou/notes' }),
      expect.objectContaining({ path: '/Users/zuiyou/notes/first.md', fileName: 'first.md', baseDir: '/Users/zuiyou/notes' }),
    ]);
  });

  it('deduplicates by path and keeps the newest metadata', () => {
    addRecentMarkdownFile(documentFor('/Users/zuiyou/notes/repeat.md', 'old-name.md'));
    addRecentMarkdownFile(documentFor('/Users/zuiyou/notes/repeat.md', 'repeat.md'));

    expect(readRecentMarkdownFiles()).toHaveLength(1);
    expect(readRecentMarkdownFiles()[0]).toEqual(
      expect.objectContaining({ path: '/Users/zuiyou/notes/repeat.md', fileName: 'repeat.md' }),
    );
  });

  it('ignores sample or pathless browser documents because they cannot be reopened later', () => {
    addRecentMarkdownFile({ path: null, fileName: 'dropped.md', baseDir: null, content: '# Dropped', isSample: false });
    addRecentMarkdownFile({ path: '/tmp/Welcome.md', fileName: 'Welcome.md', baseDir: '/tmp', content: '# Welcome', isSample: true });

    expect(readRecentMarkdownFiles()).toEqual([]);
  });

  it('keeps at most eight entries', () => {
    for (let index = 0; index < 10; index += 1) {
      addRecentMarkdownFile(documentFor(`/Users/zuiyou/notes/${index}.md`));
    }

    const recentFiles = readRecentMarkdownFiles();
    expect(recentFiles).toHaveLength(8);
    expect(recentFiles[0].fileName).toBe('9.md');
    expect(recentFiles.at(-1)?.fileName).toBe('2.md');
  });

  it('removes stale entries and can clear the list', () => {
    addRecentMarkdownFile(documentFor('/Users/zuiyou/notes/stale.md'));
    removeRecentMarkdownFile('/Users/zuiyou/notes/stale.md');
    expect(readRecentMarkdownFiles()).toEqual([]);

    addRecentMarkdownFile(documentFor('/Users/zuiyou/notes/again.md'));
    clearRecentMarkdownFiles();
    expect(readRecentMarkdownFiles()).toEqual([]);
  });
});
