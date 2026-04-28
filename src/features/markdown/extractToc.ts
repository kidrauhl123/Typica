import GithubSlugger from 'github-slugger';
import type { TocItem } from '../../shared/types';

const headingPattern = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const fencePattern = /^\s*(```|~~~)/;

export function stripMarkdownFromHeading(text: string): string {
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
    .replace(/[*_~]/g, '')
    .trim();
}

export function extractToc(markdown: string): TocItem[] {
  const slugger = new GithubSlugger();
  const toc: TocItem[] = [];
  let inFence = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (fencePattern.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) continue;

    const match = line.match(headingPattern);
    if (!match) continue;

    const level = match[1].length as TocItem['level'];
    const text = stripMarkdownFromHeading(match[2]);
    if (!text) continue;

    toc.push({ id: slugger.slug(text), text, level });
  }

  return toc;
}
