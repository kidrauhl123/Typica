// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('reader layout', () => {
  it('keeps the table of contents in a real side column instead of overlaying the article', () => {
    const appCss = readFileSync(new URL('../../styles/app.css', import.meta.url), 'utf8');
    const markdownCss = readFileSync(new URL('../../styles/markdown.css', import.meta.url), 'utf8');

    expect(appCss).toContain('grid-template-columns: minmax(0, 720px) 224px');
    expect(appCss).toContain('position: sticky');
    expect(appCss).not.toContain('position: fixed;\n  z-index: 10;\n  top: 88px;\n  right: 28px');
    expect(markdownCss).toContain('padding: 0');
  });
});
