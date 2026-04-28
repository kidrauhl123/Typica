import { describe, expect, it } from 'vitest';
import { extractToc, stripMarkdownFromHeading } from './extractToc';

describe('extractToc', () => {
  it('extracts headings with stable GitHub-style slugs', () => {
    const toc = extractToc('# Title\n\n## Intro\n### Intro\n');

    expect(toc).toEqual([
      { id: 'title', text: 'Title', level: 1 },
      { id: 'intro', text: 'Intro', level: 2 },
      { id: 'intro-1', text: 'Intro', level: 3 },
    ]);
  });

  it('ignores headings inside fenced code blocks', () => {
    const toc = extractToc('## Real\n```ts\n# Fake\n```\n### Also Real');

    expect(toc.map((item) => item.text)).toEqual(['Real', 'Also Real']);
  });

  it('strips common inline markdown from heading text', () => {
    expect(stripMarkdownFromHeading('Hello **world** and [`code`](./x)')).toBe('Hello world and code');
  });
});
