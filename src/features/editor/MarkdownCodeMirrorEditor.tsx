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
            class: `cm-md-syntax-marker cm-md-heading-marker${isActiveLine ? ' cm-md-active-marker' : ''}`,
          }),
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
