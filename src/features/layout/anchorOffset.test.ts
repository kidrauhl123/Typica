import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const appCss = readFileSync('src/styles/app.css', 'utf8');
const markdownCss = readFileSync('src/styles/markdown.css', 'utf8');

describe('top chrome and heading anchors', () => {
  it('lets TOC jumps place headings at the viewport top while the top bar can hide', () => {
    expect(appCss).toMatch(/\.top-bar\.is-hidden\s*\{[^}]*transform:\s*translateY\(/s);
    expect(appCss).not.toMatch(/scroll-padding-top:\s*var\(--anchor-offset\)/);
    expect(markdownCss).not.toMatch(/scroll-margin-top:\s*var\(--anchor-offset\)/);
  });
});
