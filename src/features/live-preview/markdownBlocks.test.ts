import { describe, expect, it } from 'vitest';
import { parseMarkdownBlocks, replaceMarkdownBlock } from './markdownBlocks';

describe('markdown live-preview blocks', () => {
  it('splits markdown into stable editable blocks while preserving rendered structures', () => {
    const blocks = parseMarkdownBlocks(`# Title\n\nParagraph with **bold**.\n\n- one\n- two\n\n> Quote\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n\`\`\`ts\nconst x = 1;\n\`\`\`\n`);

    expect(blocks.map((block) => block.type)).toEqual(['heading', 'paragraph', 'list', 'blockquote', 'table', 'code']);
    expect(blocks[4].raw).toContain('| A | B |');
    expect(blocks[5].raw).toContain('```ts');
    expect(blocks[1]).toMatchObject({ startLine: 2, endLine: 3, startOffset: 9, endOffset: 33 });
  });

  it('replaces one block without flattening the rest of the document', () => {
    const content = `# Title\n\nFirst paragraph.\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n`;
    const paragraph = parseMarkdownBlocks(content).find((block) => block.type === 'paragraph')!;

    const updated = replaceMarkdownBlock(content, paragraph.id, 'Updated **paragraph**.');

    expect(updated).toContain('# Title');
    expect(updated).toContain('Updated **paragraph**.');
    expect(updated).toContain('| A | B |');
    expect(updated).not.toContain('First paragraph.');
  });
});
