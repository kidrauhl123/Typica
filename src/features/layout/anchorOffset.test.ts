import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const appCss = readFileSync('src/styles/app.css', 'utf8');
const markdownCss = readFileSync('src/styles/markdown.css', 'utf8');

describe('heading anchor offset', () => {
  it('keeps TOC anchor jumps below the fixed top bar', () => {
    expect(appCss).toMatch(/html\s*\{[^}]*scroll-padding-top:\s*var\(--anchor-offset\)/s);
    expect(markdownCss).toMatch(/\.markdown-body\s+:is\(h1, h2, h3, h4, h5, h6\)\s*\{[^}]*scroll-margin-top:\s*var\(--anchor-offset\)/s);
  });
});
