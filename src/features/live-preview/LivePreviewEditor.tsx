import { useMemo, useState } from 'react';
import type { KeyboardEvent, Ref } from 'react';
import type { ThemeName } from '../../shared/types';
import { MarkdownContent } from '../markdown/MarkdownRenderer';
import { markdownBlockLabel, parseMarkdownBlocks, replaceMarkdownBlock, type MarkdownBlock } from './markdownBlocks';

type LivePreviewEditorProps = {
  content: string;
  baseDir: string | null;
  theme: ThemeName;
  articleRef?: Ref<HTMLElement>;
  onChange: (content: string) => void;
};

function parseHeading(raw: string) {
  const match = /^(#{1,6})\s*(.*)$/.exec(raw);
  if (!match) return null;
  return {
    level: match[1].length,
    marker: match[1],
    text: match[2],
  };
}

function ActiveBlockEditor({
  block,
  content,
  onChange,
  onEscape,
}: {
  block: MarkdownBlock;
  content: string;
  onChange: (content: string) => void;
  onEscape: () => void;
}) {
  const label = markdownBlockLabel(block.type);
  const heading = block.type === 'heading' ? parseHeading(block.raw) : null;
  const handleEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onEscape();
    }
  };

  if (heading) {
    return (
      <div className={`live-preview-heading-editor is-heading-level-${heading.level}`}>
        <span className="heading-source-marker" aria-hidden="true">
          {heading.marker}
        </span>
        <textarea
          aria-label="编辑标题文本"
          className={`heading-text-editor is-heading-level-${heading.level}`}
          value={heading.text}
          rows={1}
          spellCheck={false}
          autoFocus
          onChange={(event) => onChange(replaceMarkdownBlock(content, block.id, `${heading.marker} ${event.target.value}`))}
          onKeyDown={handleEscape}
        />
      </div>
    );
  }

  const editorClassName = block.type === 'paragraph' ? 'live-preview-block-editor prose-block-editor' : 'live-preview-block-editor';

  return (
    <textarea
      aria-label={`编辑${label}块`}
      className={editorClassName}
      value={block.raw}
      spellCheck={false}
      autoFocus
      onChange={(event) => onChange(replaceMarkdownBlock(content, block.id, event.target.value))}
      onKeyDown={handleEscape}
    />
  );
}

export function LivePreviewEditor({ content, baseDir, theme, articleRef, onChange }: LivePreviewEditorProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);

  const activeBlockExists = activeBlockId ? blocks.some((block) => block.id === activeBlockId) : true;
  const resolvedActiveBlockId = activeBlockExists ? activeBlockId : null;

  return (
    <article className="markdown-body live-preview-editor" ref={articleRef}>
      {blocks.map((block) => {
        const label = markdownBlockLabel(block.type);
        const isActive = block.id === resolvedActiveBlockId;

        if (isActive) {
          return (
            <div className={`live-preview-block is-editing is-${block.type}`} key={block.id}>
              <ActiveBlockEditor
                block={block}
                content={content}
                onChange={onChange}
                onEscape={() => setActiveBlockId(null)}
              />
            </div>
          );
        }

        return (
          <div
            className={`live-preview-block is-rendered is-${block.type}`}
            key={block.id}
            role="button"
            tabIndex={0}
            aria-label={`编辑${label}块`}
            onClick={() => setActiveBlockId(block.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                setActiveBlockId(block.id);
              }
            }}
          >
            <MarkdownContent content={block.raw} baseDir={baseDir} theme={theme} />
          </div>
        );
      })}
    </article>
  );
}
