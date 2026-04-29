import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import { convertFileSrc } from '@tauri-apps/api/core';
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough';
import { gfmTable } from 'micromark-extension-gfm-table';
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item';
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough';
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { gfmTaskListItemFromMarkdown } from 'mdast-util-gfm-task-list-item';
import type { Ref } from 'react';
import type { ThemeName } from '../../shared/types';
import { resolveMarkdownImageSrc } from './resolveAssetUrl';
import { CodeBlock } from './CodeBlock';

type MarkdownContentProps = {
  content: string;
  baseDir: string | null;
  theme: ThemeName;
};

type MarkdownRendererProps = MarkdownContentProps & {
  articleRef?: Ref<HTMLElement>;
};

function isExternalHref(href: string | undefined) {
  return Boolean(href && /^https?:\/\//i.test(href));
}

function remarkWebKitSafeGfm(this: any) {
  const data = this.data();
  const micromarkExtensions = data.micromarkExtensions || (data.micromarkExtensions = []);
  const fromMarkdownExtensions = data.fromMarkdownExtensions || (data.fromMarkdownExtensions = []);

  micromarkExtensions.push(gfmStrikethrough(), gfmTable(), gfmTaskListItem());
  fromMarkdownExtensions.push(
    gfmStrikethroughFromMarkdown(),
    gfmTableFromMarkdown(),
    gfmTaskListItemFromMarkdown(),
  );
}

const rawHtmlSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    a: [
      ...(defaultSchema.attributes?.a ?? []),
      ['target', '_blank'],
      ['rel', 'noreferrer'],
    ],
    code: [...(defaultSchema.attributes?.code ?? []), ['className', /^language-[\w-]+$/]],
    div: [...(defaultSchema.attributes?.div ?? []), ['align', 'left', 'center', 'right']],
    img: [
      ...(defaultSchema.attributes?.img ?? []),
      ['loading', 'lazy'],
    ],
    span: defaultSchema.attributes?.span ?? [],
  },
  clobberPrefix: 'typica-user-content-',
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https', 'data', 'blob', 'file', 'tauri'],
  },
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'details',
    'summary',
    'kbd',
    'sub',
    'sup',
  ],
};

export function MarkdownContent({ content, baseDir, theme }: MarkdownContentProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkWebKitSafeGfm]}
      rehypePlugins={[rehypeRaw, [rehypeSanitize, rawHtmlSchema], rehypeSlug]}
      components={{
        a: ({ href, children, ...props }) => (
          <a
            href={href}
            target={isExternalHref(href) ? '_blank' : undefined}
            rel={isExternalHref(href) ? 'noreferrer' : undefined}
            {...props}
          >
            {children}
          </a>
        ),
        img: ({ src, alt, ...props }) => (
          <img
            src={resolveMarkdownImageSrc(src, baseDir, convertFileSrc)}
            alt={alt ?? ''}
            loading="lazy"
            {...props}
          />
        ),
        code: ({ className, children, ...props }: any) => {
          const rawCode = String(children).replace(/\n$/, '');
          const language = /language-([^\s]+)/.exec(className ?? '')?.[1] ?? 'text';
          const isInlineCode = !className && !rawCode.includes('\n');

          if (isInlineCode) {
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          }

          return <CodeBlock code={rawCode} language={language} theme={theme} />;
        },
        table: ({ children }) => (
          <div className="table-wrapper">
            <table>{children}</table>
          </div>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

export function MarkdownRenderer({ content, baseDir, theme, articleRef }: MarkdownRendererProps) {
  return (
    <article className="markdown-body" ref={articleRef}>
      <MarkdownContent content={content} baseDir={baseDir} theme={theme} />
    </article>
  );
}
