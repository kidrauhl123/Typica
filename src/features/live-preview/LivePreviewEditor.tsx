import { useMemo, useState } from 'react';
import type { Ref } from 'react';
import type { ThemeName } from '../../shared/types';
import { MarkdownContent } from '../markdown/MarkdownRenderer';
import { markdownBlockLabel, parseMarkdownBlocks, replaceMarkdownBlock } from './markdownBlocks';

type LivePreviewEditorProps = {
  content: string;
  baseDir: string | null;
  theme: ThemeName;
  articleRef?: Ref<HTMLElement>;
  onChange: (content: string) => void;
};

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
              <textarea
                aria-label={`编辑${label}块`}
                className="live-preview-block-editor"
                value={block.raw}
                spellCheck={false}
                autoFocus
                onChange={(event) => onChange(replaceMarkdownBlock(content, block.id, event.target.value))}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setActiveBlockId(null);
                  }
                }}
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
