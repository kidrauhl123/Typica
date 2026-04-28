import { useMemo, useState } from 'react';
import type { MarkdownDocument } from './shared/types';
import { openMarkdownFile } from './features/file/openMarkdownFile';
import { MarkdownRenderer } from './features/markdown/MarkdownRenderer';
import { sampleMarkdown } from './features/markdown/sampleMarkdown';
import { extractToc } from './features/markdown/extractToc';
import { ThemeProvider, useTheme } from './features/theme/ThemeProvider';
import { Toc } from './features/toc/Toc';
import { useActiveHeading } from './features/toc/useActiveHeading';

const sampleDocument: MarkdownDocument = {
  path: null,
  fileName: 'Welcome.md',
  baseDir: null,
  content: sampleMarkdown,
  isSample: true,
};

function ReaderApp() {
  const [document, setDocument] = useState<MarkdownDocument>(sampleDocument);
  const [tocVisible, setTocVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();

  const tocItems = useMemo(() => extractToc(document.content), [document.content]);
  const activeId = useActiveHeading(tocItems);

  async function handleOpenFile() {
    setError(null);
    try {
      const nextDocument = await openMarkdownFile();
      if (nextDocument) setDocument(nextDocument);
    } catch (event) {
      setError(event instanceof Error ? event.message : String(event));
    }
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-block">
          <span className="brand-mark">M</span>
          <div>
            <strong>{document.fileName}</strong>
            <span>{document.isSample ? '示例文档' : document.path ?? '本地文件'}</span>
          </div>
        </div>

        <div className="top-actions">
          <button type="button" className="ghost-button" onClick={() => setTocVisible((value) => !value)}>
            {tocVisible ? '隐藏目录' : '显示目录'}
          </button>
          <button type="button" className="ghost-button" onClick={toggleTheme}>
            {theme === 'dark' ? '浅色' : '深色'}
          </button>
          <button type="button" className="primary-button" onClick={handleOpenFile}>
            打开 Markdown
          </button>
        </div>
      </header>

      {error ? <div className="error-toast">{error}</div> : null}

      <main className="reader-layout">
        <MarkdownRenderer content={document.content} baseDir={document.baseDir} theme={theme} />
        <Toc items={tocItems} activeId={activeId} visible={tocVisible} />
      </main>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ReaderApp />
    </ThemeProvider>
  );
}
