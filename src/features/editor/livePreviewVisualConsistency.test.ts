// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readCss(relativePath: string) {
  return readFileSync(new URL(`../../styles/${relativePath}`, import.meta.url), 'utf8');
}

describe('CodeMirror Live Preview visual consistency', () => {
  it('uses the same reading typography scale as rendered Markdown', () => {
    const markdownCss = readCss('markdown.css');
    const appCss = readCss('app.css');

    expect(markdownCss).toContain("font-family: ui-serif, 'Songti SC', 'Noto Serif CJK SC', 'Iowan Old Style', Georgia, serif;");
    expect(markdownCss).toContain('font-size: 17px;');
    expect(markdownCss).toContain('line-height: 1.78;');
    expect(markdownCss).toContain('font-size: clamp(2.1rem, 5vw, 3.05rem);');
    expect(markdownCss).toContain('font-size: 1.55rem;');
    expect(markdownCss).toContain('font-size: 1.2rem;');

    expect(appCss).toContain("font-family: ui-serif, 'Songti SC', 'Noto Serif CJK SC', 'Iowan Old Style', Georgia, serif;");
    expect(appCss).toContain('font-size: 17px;');
    expect(appCss).toContain('line-height: 1.78;');
    expect(appCss).toContain('font-size: clamp(2.1rem, 5vw, 3.05rem);');
    expect(appCss).toContain('font-size: 1.55rem;');
    expect(appCss).toContain('font-size: 1.2rem;');
  });

  it('keeps the edit surface page-like instead of a separate textarea/card', () => {
    const appCss = readCss('app.css');

    expect(appCss).toContain('.codemirror-editor-panel {\n  grid-column: 1;\n  width: 100%;\n  min-height: calc(100vh - 170px);\n  overflow: visible;\n  border: 0;\n  border-radius: 0;\n  background: transparent;\n  box-shadow: none;\n}');
    expect(appCss).toContain('caret-color: var(--accent-strong);');
  });

  it('forces CodeMirror text layers to inherit rendered Markdown typography', () => {
    const appCss = readCss('app.css');

    expect(appCss).toContain('.markdown-codemirror-host .cm-editor {\n  min-height: calc(100vh - 170px);\n  background: transparent;\n  color: var(--text-primary);\n  font-family: ui-serif, \'Songti SC\', \'Noto Serif CJK SC\', \'Iowan Old Style\', Georgia, serif;\n  font-size: 17px;\n  line-height: 1.78;');
    expect(appCss).toContain('.markdown-codemirror-host .cm-content {\n  padding: 0;\n  caret-color: var(--accent-strong);\n  font-family: inherit;\n  font-size: inherit;\n  line-height: inherit;\n  letter-spacing: inherit;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-line {\n  padding: 0;\n  font-family: inherit;\n  font-size: inherit;\n  line-height: inherit;\n  letter-spacing: inherit;\n}');
  });

  it('styles inactive list markers as reading-mode bullets with nested indentation', () => {
    const appCss = readCss('app.css');

    expect(appCss).toContain('.markdown-codemirror-host .cm-md-list {\n  position: relative;\n  padding-left: 1.45rem;\n  line-height: 1.78;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-list-preview-bullet {\n  display: inline-block;\n  min-width: 1.1rem;\n  margin-left: -1.45rem;\n  color: var(--text-muted);\n  font-family: -apple-system, BlinkMacSystemFont, \'SF Pro Text\', \'PingFang SC\', sans-serif;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-list-preview-bullet.cm-md-list-level-2 {\n  margin-left: -0.55rem;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-list-marker.cm-md-inactive-marker {\n  font-size: 0;\n  opacity: 0;\n}');
  });

  it('styles editable tables as Obsidian-like rendered table controls instead of source fallback', () => {
    const appCss = readCss('app.css');

    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-preview {\n  display: block;\n  overflow-x: auto;\n  margin: 1.6rem 0;\n  border: 1px solid var(--border-subtle);\n  border-radius: 14px;\n  background: color-mix(in srgb, var(--page-bg), transparent 4%);\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-toolbar {\n  display: flex;\n  gap: 0.4rem;\n  justify-content: flex-end;\n  padding: 0.45rem 0.55rem;\n  border-bottom: 1px solid var(--border-subtle);\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-cell-input {\n  width: 100%;\n  min-width: 7rem;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  outline: none;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-header-cell,\n.markdown-codemirror-host .cm-md-table-row-cell {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: center;\n  gap: 0.35rem;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-inline-control {\n  border: 0;\n  border-radius: 999px;\n  background: transparent;\n  color: color-mix(in srgb, var(--text-muted), transparent 16%);\n  cursor: pointer;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-hidden-source {\n  color: transparent;\n  font-size: 0;\n  line-height: 0;\n  opacity: 1;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-table-hidden-source .cm-md-table-preview {\n  color: var(--text-primary);\n  font-size: 1rem;\n  line-height: 1.55;\n}');
  });

  it('styles common raw HTML elements like polished Markdown content', () => {
    const markdownCss = readCss('markdown.css');

    expect(markdownCss).toContain('.markdown-body details {\n  margin: 1.5rem 0;\n  border: 1px solid var(--border-subtle);\n  border-radius: 14px;\n  background: color-mix(in srgb, var(--surface), transparent 24%);\n}');
    expect(markdownCss).toContain('.markdown-body summary {\n  cursor: pointer;\n  padding: 0.75rem 1rem;\n  color: var(--text-secondary);\n  font-family: -apple-system, BlinkMacSystemFont, \'SF Pro Text\', \'PingFang SC\', sans-serif;\n  font-weight: 650;\n}');
    expect(markdownCss).toContain('.markdown-body kbd {\n  border: 1px solid color-mix(in srgb, var(--border-subtle), transparent 18%);\n  border-bottom-width: 2px;\n  border-radius: 7px;\n  padding: 0.08em 0.38em;\n  background: var(--code-bg);\n  font-family: \'SF Mono\', \'JetBrains Mono\', ui-monospace, monospace;\n  font-size: 0.84em;\n}');
  });

  it('styles inactive fenced code blocks as rendered code cards while active blocks remain editable', () => {
    const appCss = readCss('app.css');

    expect(appCss).toContain('.markdown-codemirror-host .cm-md-code-block {\n  font-family: \'SF Mono\', \'JetBrains Mono\', ui-monospace, monospace;\n  font-size: 0.88rem;\n  line-height: 1.65;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-code-block-inactive.cm-md-code-block-body {\n  background: var(--code-bg);\n  color: var(--text-primary);\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-code-block-inactive.cm-md-code-fence-marker {\n  height: 0;\n  overflow: hidden;\n  font-size: 0;\n  line-height: 0;\n  opacity: 0;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-code-block-active {\n  background: color-mix(in srgb, var(--code-bg), transparent 28%);\n}');
  });

  it('collapses inactive Markdown syntax so edited text aligns with reading output', () => {
    const appCss = readCss('app.css');

    expect(appCss).toContain('.markdown-codemirror-host .cm-md-inline-marker.cm-md-inactive-marker {\n  color: color-mix(in srgb, var(--text-muted), transparent 66%);\n  font-size: 0;\n  opacity: 0;\n  pointer-events: none;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-heading-marker.cm-md-inactive-marker {\n  color: color-mix(in srgb, var(--text-muted), transparent 64%);\n  font-size: 0;\n  opacity: 0;\n}');
    expect(appCss).toContain('.markdown-codemirror-host .cm-md-link-destination.cm-md-inactive-destination,\n.markdown-codemirror-host .cm-md-image-destination.cm-md-inactive-destination {\n  font-size: 0;\n  opacity: 0;\n  pointer-events: none;\n}');
  });
});
