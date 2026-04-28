import { useState } from 'react';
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

async function copyTextToClipboard(text: string) {
  if (!navigator.clipboard?.writeText) {
    throw new Error('当前环境不支持复制到剪贴板');
  }

  await navigator.clipboard.writeText(text);
}

export function CodeBlock({ code, language = 'text' }: CodeBlockProps) {
  const normalizedLanguage = normalizeLanguage(language);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function handleCopy() {
    try {
      await copyTextToClipboard(code);
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 1600);
    } catch {
      setCopyState('failed');
      window.setTimeout(() => setCopyState('idle'), 1800);
    }
  }

  const copyLabel = copyState === 'copied' ? '已复制' : copyState === 'failed' ? '复制失败' : '复制';

  return (
    <figure className="code-card">
      <figcaption className="code-caption">
        <span>{normalizedLanguage}</span>
        <button type="button" className="code-copy-button" aria-label="复制代码" onClick={handleCopy}>
          {copyLabel}
        </button>
      </figcaption>
      <pre>
        <code className={`language-${normalizedLanguage}`}>{code}</code>
      </pre>
    </figure>
  );
}
