export type MarkdownBlockType = 'heading' | 'paragraph' | 'list' | 'blockquote' | 'code' | 'table';

export type MarkdownBlock = {
  id: string;
  type: MarkdownBlockType;
  raw: string;
  separator: string;
  startLine: number;
  endLine: number;
  startOffset: number;
  endOffset: number;
};

function isBlank(line: string) {
  return line.trim() === '';
}

function isHeading(line: string) {
  return /^#{1,6}\s+/.test(line);
}

function isFence(line: string) {
  return /^\s*(```|~~~)/.exec(line)?.[1] ?? null;
}

function isBlockquote(line: string) {
  return /^\s*>\s?/.test(line);
}

function isListItem(line: string) {
  return /^\s*(?:[-*+]\s+|\d+[.)]\s+)/.test(line);
}

function isLikelyTableRow(line: string) {
  return line.includes('|') && line.trim().length > 0;
}

function isTableSeparator(line: string) {
  return /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function isTableStart(lines: string[], index: number) {
  return isLikelyTableRow(lines[index] ?? '') && isTableSeparator(lines[index + 1] ?? '');
}

function isSpecialBlockStart(lines: string[], index: number) {
  const line = lines[index] ?? '';
  return Boolean(isHeading(line) || isFence(line) || isBlockquote(line) || isListItem(line) || isTableStart(lines, index));
}

function separatorAfter(lines: string[], rawEndLine: number) {
  let afterEndLine = rawEndLine;
  while (afterEndLine < lines.length && isBlank(lines[afterEndLine])) {
    afterEndLine += 1;
  }

  if (rawEndLine >= lines.length) {
    return { separator: '', afterEndLine };
  }

  return {
    separator: '\n' + '\n'.repeat(afterEndLine - rawEndLine),
    afterEndLine,
  };
}

function makeBlock(
  blocks: MarkdownBlock[],
  type: MarkdownBlockType,
  lines: string[],
  lineStartOffsets: number[],
  contentLength: number,
  startLine: number,
  rawEndLine: number,
) {
  const { separator, afterEndLine } = separatorAfter(lines, rawEndLine);
  blocks.push({
    id: `block-${blocks.length}`,
    type,
    raw: lines.slice(startLine, rawEndLine).join('\n'),
    separator,
    startLine,
    endLine: rawEndLine,
    startOffset: lineStartOffsets[startLine] ?? contentLength,
    endOffset: rawEndLine >= lines.length ? contentLength : Math.max(lineStartOffsets[rawEndLine] - 1, 0),
  });
  return afterEndLine;
}

export function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const lines = content.split('\n');
  const lineStartOffsets = lines.reduce<number[]>((offsets, line, index) => {
    if (index === 0) return [0];
    return [...offsets, offsets[index - 1] + lines[index - 1].length + 1];
  }, []);
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    while (index < lines.length && isBlank(lines[index])) index += 1;
    if (index >= lines.length) break;

    const startLine = index;
    const line = lines[index];

    if (isHeading(line)) {
      index = makeBlock(blocks, 'heading', lines, lineStartOffsets, content.length, startLine, index + 1);
      continue;
    }

    const fence = isFence(line);
    if (fence) {
      index += 1;
      while (index < lines.length && !lines[index].trimStart().startsWith(fence)) index += 1;
      if (index < lines.length) index += 1;
      index = makeBlock(blocks, 'code', lines, lineStartOffsets, content.length, startLine, index);
      continue;
    }

    if (isTableStart(lines, index)) {
      index += 2;
      while (index < lines.length && isLikelyTableRow(lines[index]) && !isBlank(lines[index])) index += 1;
      index = makeBlock(blocks, 'table', lines, lineStartOffsets, content.length, startLine, index);
      continue;
    }

    if (isListItem(line)) {
      index += 1;
      while (index < lines.length && !isBlank(lines[index]) && (isListItem(lines[index]) || /^\s{2,}\S/.test(lines[index]))) {
        index += 1;
      }
      index = makeBlock(blocks, 'list', lines, lineStartOffsets, content.length, startLine, index);
      continue;
    }

    if (isBlockquote(line)) {
      index += 1;
      while (index < lines.length && !isBlank(lines[index]) && isBlockquote(lines[index])) index += 1;
      index = makeBlock(blocks, 'blockquote', lines, lineStartOffsets, content.length, startLine, index);
      continue;
    }

    index += 1;
    while (index < lines.length && !isBlank(lines[index]) && !isSpecialBlockStart(lines, index)) index += 1;
    index = makeBlock(blocks, 'paragraph', lines, lineStartOffsets, content.length, startLine, index);
  }

  return blocks;
}

export function replaceMarkdownBlock(content: string, blockId: string, nextRaw: string) {
  const normalizedRaw = nextRaw.replace(/\n+$/g, '');
  return parseMarkdownBlocks(content)
    .map((block) => `${block.id === blockId ? normalizedRaw : block.raw}${block.separator}`)
    .join('');
}

export function markdownBlockLabel(type: MarkdownBlockType) {
  const labels: Record<MarkdownBlockType, string> = {
    heading: '标题',
    paragraph: '段落',
    list: '列表',
    blockquote: '引用',
    code: '代码',
    table: '表格',
  };
  return labels[type];
}
