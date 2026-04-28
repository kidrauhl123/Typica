// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Markdown WebKit compatibility', () => {
  it('avoids markdown plugins known to emit unsupported lookbehind regex in macOS 12 WKWebView', () => {
    const source = readFileSync(new URL('./MarkdownRenderer.tsx', import.meta.url), 'utf8');

    expect(source).not.toContain("from 'remark-gfm'");
    expect(source).not.toContain('micromark-extension-gfm-autolink-literal');
    expect(source).not.toContain('mdast-util-gfm-autolink-literal');
  });
});
