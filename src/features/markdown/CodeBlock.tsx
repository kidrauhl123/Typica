import type { ThemeName } from '../../shared/types';

type CodeBlockProps = {
  code: string;
  language?: string;
  theme: ThemeName;
};

function normalizeLanguage(language: string | undefined) {
  const value = (language || 'text').trim().toLowerCase();
  if (!value) return 'text';
  if (value === 'sh' || value === 'shell' || value === 'zsh') return 'bash';
  if (value === 'md') return 'markdown';
  if (value === 'yml') return 'yaml';
  if (value === 'plain') return 'text';
  return value;
}

export function CodeBlock({ code, language = 'text' }: CodeBlockProps) {
  const normalizedLanguage = normalizeLanguage(language);

  return (
    <figure className="code-card">
      <figcaption className="code-caption">{normalizedLanguage}</figcaption>
      <pre>
        <code className={`language-${normalizedLanguage}`}>{code}</code>
      </pre>
    </figure>
  );
}
