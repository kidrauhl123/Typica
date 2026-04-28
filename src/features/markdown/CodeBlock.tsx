import { useEffect, useState } from 'react';
import type { ThemeName } from '../../shared/types';

type CodeBlockProps = {
  code: string;
  language?: string;
  theme: ThemeName;
};

type Highlighter = {
  codeToHtml: (code: string, options: { lang: string; theme: string }) => string;
};

let highlighterPromise: Promise<Highlighter> | null = null;

async function getHighlighter(): Promise<Highlighter> {
  highlighterPromise ??= Promise.all([
    import('shiki/core'),
    import('shiki/engine/javascript'),
    import('@shikijs/themes/github-light-default'),
    import('@shikijs/themes/github-dark-default'),
    import('@shikijs/langs/typescript'),
    import('@shikijs/langs/javascript'),
    import('@shikijs/langs/tsx'),
    import('@shikijs/langs/jsx'),
    import('@shikijs/langs/css'),
    import('@shikijs/langs/html'),
    import('@shikijs/langs/json'),
    import('@shikijs/langs/markdown'),
    import('@shikijs/langs/bash'),
    import('@shikijs/langs/rust'),
    import('@shikijs/langs/toml'),
    import('@shikijs/langs/yaml'),
  ]).then(
    async ([
      { createHighlighterCore },
      { createJavaScriptRegexEngine },
      githubLight,
      githubDark,
      typescript,
      javascript,
      tsx,
      jsx,
      css,
      html,
      json,
      markdown,
      bash,
      rust,
      toml,
      yaml,
    ]) =>
      createHighlighterCore({
        themes: [githubLight.default, githubDark.default],
        langs: [
          typescript.default,
          javascript.default,
          tsx.default,
          jsx.default,
          css.default,
          html.default,
          json.default,
          markdown.default,
          bash.default,
          rust.default,
          toml.default,
          yaml.default,
        ],
        engine: createJavaScriptRegexEngine(),
      }),
  );

  return highlighterPromise;
}

function normalizeLanguage(language: string | undefined) {
  const value = (language || 'text').toLowerCase();
  if (value === 'sh' || value === 'shell' || value === 'zsh') return 'bash';
  if (value === 'md') return 'markdown';
  if (value === 'yml') return 'yaml';
  if (value === 'text' || value === 'plain') return 'txt';
  return value;
}

export function CodeBlock({ code, language = 'text', theme }: CodeBlockProps) {
  const [html, setHtml] = useState<string | null>(null);
  const normalizedLanguage = normalizeLanguage(language);

  useEffect(() => {
    let cancelled = false;
    setHtml(null);

    getHighlighter()
      .then((highlighter) =>
        highlighter.codeToHtml(code, {
          lang: normalizedLanguage,
          theme: theme === 'dark' ? 'github-dark-default' : 'github-light-default',
        }),
      )
      .then((result) => {
        if (!cancelled) setHtml(result);
      })
      .catch(() => {
        if (!cancelled) setHtml(null);
      });

    return () => {
      cancelled = true;
    };
  }, [code, normalizedLanguage, theme]);

  return (
    <figure className="code-card">
      <figcaption className="code-caption">{language || 'text'}</figcaption>
      {html ? (
        <div className="shiki-host" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre>
          <code>{code}</code>
        </pre>
      )}
    </figure>
  );
}
