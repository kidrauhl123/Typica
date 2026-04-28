import { useEffect, useMemo, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { EditorState, RangeSetBuilder } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, keymap } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';

export type MarkdownCodeMirrorEditorProps = {
  content: string;
  onChange: (content: string) => void;
};

declare global {
  interface HTMLElement {
    __markdownCodeMirrorView?: EditorView;
  }
}

function markdownLineClasses(text: string) {
  const trimmed = text.trim();
  const classes: string[] = [];
  const heading = /^(#{1,6})(?:\s|$)/.exec(text);

  if (heading) {
    classes.push('cm-md-heading', `cm-md-heading-${heading[1].length}`);
    return classes;
  }

  if (/^(```|~~~)/.test(trimmed)) {
    classes.push('cm-md-code-fence');
    return classes;
  }

  if (/^>\s?/.test(trimmed)) {
    classes.push('cm-md-blockquote');
    return classes;
  }

  if (/^(?:[-+*]|\d+[.)])\s+/.test(trimmed)) {
    classes.push('cm-md-list');
    return classes;
  }

  if (/^\|.*\|$/.test(trimmed)) {
    classes.push('cm-md-table');
    return classes;
  }

  if (trimmed.length > 0) {
    classes.push('cm-md-paragraph');
  }

  return classes;
}

function headingMarkerRange(text: string) {
  const match = /^(#{1,6})(?:\s|$)/.exec(text);
  if (!match) return null;
  return { from: 0, to: match[1].length };
}

type InlineDecorationRange = {
  from: number;
  to: number;
  className: string;
};

type ClaimedRange = {
  from: number;
  to: number;
};

function rangeIsFree(from: number, to: number, claimed: ClaimedRange[]) {
  return claimed.every((range) => to <= range.from || from >= range.to);
}

function addInlineRange(ranges: InlineDecorationRange[], from: number, to: number, className: string) {
  if (to <= from) return;
  ranges.push({ from, to, className });
}

function claimInlineSyntaxSpan(claimed: ClaimedRange[], from: number, to: number) {
  claimed.push({ from, to });
}

function collectCodeSpanDecorations(text: string, ranges: InlineDecorationRange[], claimed: ClaimedRange[]) {
  const codePattern = /`([^`\n]+)`/g;
  for (const match of text.matchAll(codePattern)) {
    const full = match[0];
    const start = match.index ?? 0;
    const end = start + full.length;
    if (!rangeIsFree(start, end, claimed)) continue;

    claimInlineSyntaxSpan(claimed, start, end);
    addInlineRange(ranges, start, start + 1, 'cm-md-inline-marker cm-md-code-marker');
    addInlineRange(ranges, start + 1, end - 1, 'cm-md-inline-code');
    addInlineRange(ranges, end - 1, end, 'cm-md-inline-marker cm-md-code-marker');
  }
}

function collectLinkDecorations(text: string, ranges: InlineDecorationRange[], claimed: ClaimedRange[]) {
  const linkPattern = /\[([^\]\n]+)\]\(([^)\n]+)\)/g;
  for (const match of text.matchAll(linkPattern)) {
    const full = match[0];
    const label = match[1];
    const destination = match[2];
    const start = match.index ?? 0;
    const end = start + full.length;
    if (!rangeIsFree(start, end, claimed)) continue;

    const labelStart = start + 1;
    const labelEnd = labelStart + label.length;
    const destinationStart = labelEnd + 2;
    const destinationEnd = destinationStart + destination.length;

    claimInlineSyntaxSpan(claimed, start, end);
    addInlineRange(ranges, start, labelStart, 'cm-md-inline-marker cm-md-link-marker');
    addInlineRange(ranges, labelStart, labelEnd, 'cm-md-link-text');
    addInlineRange(ranges, labelEnd, destinationStart, 'cm-md-inline-marker cm-md-link-marker');
    addInlineRange(ranges, destinationStart, destinationEnd, 'cm-md-link-destination');
    addInlineRange(ranges, destinationEnd, end, 'cm-md-inline-marker cm-md-link-marker');
  }
}

function delimiterCanOpenOrClose(text: string, position: number, delimiter: string) {
  if (delimiter.length > 1) return true;
  const previous = text[position - 1];
  const next = text[position + 1];
  return previous !== delimiter && next !== delimiter;
}

function collectDelimitedDecorations(
  text: string,
  delimiter: string,
  contentClassName: string,
  markerClassName: string,
  ranges: InlineDecorationRange[],
  claimed: ClaimedRange[],
) {
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const start = text.indexOf(delimiter, searchFrom);
    if (start < 0) break;
    const contentStart = start + delimiter.length;
    if (!delimiterCanOpenOrClose(text, start, delimiter)) {
      searchFrom = contentStart;
      continue;
    }

    let end = text.indexOf(delimiter, contentStart);
    while (end >= 0 && !delimiterCanOpenOrClose(text, end, delimiter)) {
      end = text.indexOf(delimiter, end + delimiter.length);
    }
    if (end < 0) break;

    const content = text.slice(contentStart, end);
    const fullEnd = end + delimiter.length;
    if (content.trim() && rangeIsFree(start, fullEnd, claimed)) {
      claimInlineSyntaxSpan(claimed, start, fullEnd);
      addInlineRange(ranges, start, contentStart, `cm-md-inline-marker ${markerClassName}`);
      addInlineRange(ranges, contentStart, end, contentClassName);
      addInlineRange(ranges, end, fullEnd, `cm-md-inline-marker ${markerClassName}`);
    }
    searchFrom = fullEnd;
  }
}

function inlineMarkdownDecorations(text: string) {
  const ranges: InlineDecorationRange[] = [];
  const claimed: ClaimedRange[] = [];

  collectCodeSpanDecorations(text, ranges, claimed);
  collectLinkDecorations(text, ranges, claimed);
  collectDelimitedDecorations(text, '**', 'cm-md-strong', 'cm-md-strong-marker', ranges, claimed);
  collectDelimitedDecorations(text, '__', 'cm-md-strong', 'cm-md-strong-marker', ranges, claimed);
  collectDelimitedDecorations(text, '*', 'cm-md-emphasis', 'cm-md-emphasis-marker', ranges, claimed);
  collectDelimitedDecorations(text, '_', 'cm-md-emphasis', 'cm-md-emphasis-marker', ranges, claimed);

  return ranges.sort((left, right) => left.from - right.from || left.to - right.to);
}

function buildLivePreviewDecorations(view: EditorView) {
  const builder = new RangeSetBuilder<Decoration>();
  const activeLineNumber = view.state.doc.lineAt(view.state.selection.main.head).number;

  for (const { from, to } of view.visibleRanges) {
    for (let position = from; position <= to; ) {
      const line = view.state.doc.lineAt(position);
      const classes = markdownLineClasses(line.text);
      const isActiveLine = line.number === activeLineNumber;
      if (isActiveLine) classes.push('cm-md-active-line');

      if (classes.length > 0) {
        builder.add(line.from, line.from, Decoration.line({ class: classes.join(' ') }));
      }

      const headingMarker = headingMarkerRange(line.text);
      if (headingMarker) {
        builder.add(
          line.from + headingMarker.from,
          line.from + headingMarker.to,
          Decoration.mark({
            class: `cm-md-syntax-marker cm-md-heading-marker ${isActiveLine ? 'cm-md-active-marker' : 'cm-md-inactive-marker'}`,
          }),
        );
      }

      for (const inlineRange of inlineMarkdownDecorations(line.text)) {
        let className = inlineRange.className;
        if (className.includes('cm-md-inline-marker')) {
          className = `${className} ${isActiveLine ? 'cm-md-active-marker' : 'cm-md-inactive-marker'}`;
        }
        if (className.includes('cm-md-link-destination')) {
          className = `${className} ${isActiveLine ? 'cm-md-active-destination' : 'cm-md-inactive-destination'}`;
        }
        builder.add(
          line.from + inlineRange.from,
          line.from + inlineRange.to,
          Decoration.mark({ class: className }),
        );
      }

      if (line.to >= to) break;
      position = line.to + 1;
    }
  }

  return builder.finish();
}

const livePreviewDecorations = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildLivePreviewDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || update.selectionSet) {
        this.decorations = buildLivePreviewDecorations(update.view);
      }
    }
  },
  {
    decorations: (value) => value.decorations,
  },
);

function createExtensions(onChange: (content: string) => void): Extension[] {
  return [
    history(),
    markdown(),
    livePreviewDecorations,
    keymap.of([...defaultKeymap, ...historyKeymap]),
    EditorView.lineWrapping,
    EditorState.tabSize.of(2),
    EditorView.contentAttributes.of({
      'aria-label': 'Markdown 编辑器',
      spellcheck: 'false',
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChange(update.state.doc.toString());
      }
    }),
  ];
}

export function MarkdownCodeMirrorEditor({ content, onChange }: MarkdownCodeMirrorEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const extensions = useMemo(
    () =>
      createExtensions((nextContent) => {
        onChangeRef.current(nextContent);
      }),
    [],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: content,
        extensions,
      }),
    });
    view.dom.__markdownCodeMirrorView = view;
    viewRef.current = view;
    view.focus();

    return () => {
      delete view.dom.__markdownCodeMirrorView;
      view.destroy();
      viewRef.current = null;
    };
  }, [extensions]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const current = view.state.doc.toString();
    if (current === content) return;

    const anchor = Math.min(view.state.selection.main.anchor, content.length);
    const head = Math.min(view.state.selection.main.head, content.length);
    view.dispatch({
      changes: { from: 0, to: current.length, insert: content },
      selection: { anchor, head },
    });
  }, [content]);

  return (
    <section className="editor-panel codemirror-editor-panel" aria-label="Markdown 编辑器">
      <div ref={hostRef} className="markdown-codemirror-host" />
    </section>
  );
}
