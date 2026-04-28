// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('CodeBlock startup compatibility', () => {
  it('does not import Shiki chunks during app startup on macOS WKWebView', () => {
    const source = readFileSync(new URL('./CodeBlock.tsx', import.meta.url), 'utf8');

    expect(source).not.toContain("import('shiki/core')");
    expect(source).not.toContain("import('shiki/engine/javascript')");
    expect(source).not.toContain("@shikijs/langs");
  });
});
