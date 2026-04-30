import { useEffect, useMemo, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { EditorState, RangeSetBuilder } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, keymap } from '@codemirror/view';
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

function listMarkerRange(text: string): ListMarkerRange | null {
  const match = /^(?<indent>\s*)(?<marker>(?:[-+*]|\d+[.)]))\s+/.exec(text);
  if (!match?.groups) return null;
  const indent = match.groups.indent;
  const marker = match.groups.marker;
  return {
    from: 0,
    to: match[0].length,
    level: Math.floor(indent.length / 2) + 1,
    ordered: /^\d/.test(marker),
  };
}

function headingMarkerRange(text: string) {
  const match = /^(#{1,6})(?:\s|$)/.exec(text);
  if (!match) return null;
  return { from: 0, to: match[1].length };
}

type InlineDecorationRange = {
  from: number;
  to: number;
  className: string;
  revealFrom?: number;
  revealTo?: number;
};

type ImagePreviewRange = {
  position: number;
  alt: string;
  src: string;
};

type TaskCheckboxRange = {
  from: number;
  to: number;
  checked: boolean;
  label: string;
};

type ListMarkerRange = {
  from: number;
  to: number;
  level: number;
  ordered: boolean;
};

type ClaimedRange = {
  from: number;
  to: number;
};

function rangeIsFree(from: number, to: number, claimed: ClaimedRange[]) {
  return claimed.every((range) => to <= range.from || from >= range.to);
}

function addInlineRange(
  ranges: InlineDecorationRange[],
  from: number,
  to: number,
  className: string,
  revealRange?: { from: number; to: number },
) {
  if (to <= from) return;
  ranges.push({ from, to, className, revealFrom: revealRange?.from, revealTo: revealRange?.to });
}

function claimInlineSyntaxSpan(claimed: ClaimedRange[], from: number, to: number) {
  claimed.push({ from, to });
}

class ListMarkerWidget extends WidgetType {
  constructor(
    private readonly level: number,
    private readonly ordered: boolean,
  ) {
    super();
  }

  eq(other: ListMarkerWidget) {
    return other.level === this.level && other.ordered === this.ordered;
  }

  toDOM() {
    const marker = document.createElement('span');
    marker.className = `cm-md-list-preview-bullet cm-md-list-level-${this.level}`;
    marker.textContent = this.ordered ? '1.' : '•';
    marker.setAttribute('aria-hidden', 'true');
    return marker;
  }

  ignoreEvent() {
    return false;
  }
}

class TaskCheckboxWidget extends WidgetType {
  constructor(
    private readonly from: number,
    private readonly to: number,
    private readonly checked: boolean,
    private readonly label: string,
  ) {
    super();
  }

  eq(other: TaskCheckboxWidget) {
    return (
      other.from === this.from && other.to === this.to && other.checked === this.checked && other.label === this.label
    );
  }

  updateDOM(dom: HTMLElement) {
    if (!(dom instanceof HTMLButtonElement)) return false;
    this.updateButtonState(dom, this.checked);
    return true;
  }

  private updateButtonState(button: HTMLButtonElement, checked: boolean) {
    button.dataset.checked = String(checked);
    button.setAttribute('aria-checked', String(checked));
    button.classList.toggle('cm-md-task-checked', checked);
    button.classList.toggle('cm-md-task-unchecked', !checked);
    button.textContent = checked ? '✓' : '';
  }

  private toggle(view: EditorView, button: HTMLButtonElement) {
    const checked = button.dataset.checked === 'true';
    const nextChecked = !checked;
    this.updateButtonState(button, nextChecked);
    view.dispatch({
      changes: {
        from: this.from,
        to: this.to,
        insert: checked ? '[ ]' : '[x]',
      },
    });
    view.focus();
  }

  toDOM(view: EditorView) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'checkbox');
    button.setAttribute('aria-checked', String(this.checked));
    button.setAttribute('aria-label', this.label);
    button.dataset.from = String(this.from);
    button.dataset.to = String(this.to);
    button.dataset.checked = String(this.checked);
    button.title = this.checked ? '标记为未完成' : '标记为完成';
    button.className = `cm-md-task-marker cm-md-task-checkbox ${
      this.checked ? 'cm-md-task-checked' : 'cm-md-task-unchecked'
    }`;
    button.textContent = this.checked ? '✓' : '';
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.toggle(view, button);
    });
    button.addEventListener('keydown', (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      this.toggle(view, button);
    });
    return button;
  }

  ignoreEvent() {
    return true;
  }
}

class ImagePreviewWidget extends WidgetType {
  constructor(
    private readonly src: string,
    private readonly alt: string,
  ) {
    super();
  }

  eq(other: ImagePreviewWidget) {
    return other.src === this.src && other.alt === this.alt;
  }

  toDOM() {
    const wrapper = document.createElement('span');
    wrapper.className = 'cm-md-image-preview-card';
    const image = document.createElement('img');
    image.className = 'cm-md-image-preview';
    image.alt = this.alt;
    image.src = this.src;
    image.loading = 'lazy';
    wrapper.appendChild(image);
    return wrapper;
  }

  ignoreEvent() {
    return false;
  }
}

function collectCodeSpanDecorations(text: string, ranges: InlineDecorationRange[], claimed: ClaimedRange[]) {
  const codePattern = /`([^`\n]+)`/g;
  for (const match of text.matchAll(codePattern)) {
    const full = match[0];
    const start = match.index ?? 0;
    const end = start + full.length;
    if (!rangeIsFree(start, end, claimed)) continue;

    const revealRange = { from: start, to: end };
    claimInlineSyntaxSpan(claimed, start, end);
    addInlineRange(ranges, start, start + 1, 'cm-md-inline-marker cm-md-code-marker', revealRange);
    addInlineRange(ranges, start + 1, end - 1, 'cm-md-inline-code', revealRange);
    addInlineRange(ranges, end - 1, end, 'cm-md-inline-marker cm-md-code-marker', revealRange);
  }
}

function collectImageDecorations(
  text: string,
  ranges: InlineDecorationRange[],
  claimed: ClaimedRange[],
  imagePreviews: ImagePreviewRange[],
) {
  const imagePattern = /!\[([^\]\n]*)\]\(([^)\n]+)\)/g;
  for (const match of text.matchAll(imagePattern)) {
    const full = match[0];
    const alt = match[1];
    const destination = match[2];
    const start = match.index ?? 0;
    const end = start + full.length;
    if (!rangeIsFree(start, end, claimed)) continue;

    const altStart = start + 2;
    const altEnd = altStart + alt.length;
    const destinationStart = altEnd + 2;
    const destinationEnd = destinationStart + destination.length;

    const revealRange = { from: start, to: end };
    claimInlineSyntaxSpan(claimed, start, end);
    addInlineRange(ranges, start, altStart, 'cm-md-inline-marker cm-md-image-marker', revealRange);
    addInlineRange(ranges, altStart, altEnd, 'cm-md-image-alt', revealRange);
    addInlineRange(ranges, altEnd, destinationStart, 'cm-md-inline-marker cm-md-image-marker', revealRange);
    addInlineRange(ranges, destinationStart, destinationEnd, 'cm-md-image-destination', revealRange);
    addInlineRange(ranges, destinationEnd, end, 'cm-md-inline-marker cm-md-image-marker', revealRange);
    imagePreviews.push({ position: end, alt, src: destination });
  }
}

function collectLinkDecorations(text: string, ranges: InlineDecorationRange[], claimed: ClaimedRange[]) {
  const linkPattern = /\[([^\]\n]+)\]\(([^)\n]+)\)/g;
  for (const match of text.matchAll(linkPattern)) {
    const full = match[0];
    const label = match[1];
    const destination = match[2];
    const start = match.index ?? 0;
    const end = start + full.length;
    if (!rangeIsFree(start, end, claimed)) continue;

    const labelStart = start + 1;
    const labelEnd = labelStart + label.length;
    const destinationStart = labelEnd + 2;
    const destinationEnd = destinationStart + destination.length;

    const revealRange = { from: start, to: end };
    claimInlineSyntaxSpan(claimed, start, end);
    addInlineRange(ranges, start, labelStart, 'cm-md-inline-marker cm-md-link-marker', revealRange);
    addInlineRange(ranges, labelStart, labelEnd, 'cm-md-link-text', revealRange);
    addInlineRange(ranges, labelEnd, destinationStart, 'cm-md-inline-marker cm-md-link-marker', revealRange);
    addInlineRange(ranges, destinationStart, destinationEnd, 'cm-md-link-destination', revealRange);
    addInlineRange(ranges, destinationEnd, end, 'cm-md-inline-marker cm-md-link-marker', revealRange);
  }
}

function collectTaskDecorations(
  text: string,
  ranges: InlineDecorationRange[],
  claimed: ClaimedRange[],
  taskCheckboxes: TaskCheckboxRange[],
) {
  const match = /^(\s*(?:[-+*]|\d+[.)])\s+)(\[[ xX]\])/.exec(text);
  if (!match) return;

  const markerStart = match[1].length;
  const markerEnd = markerStart + match[2].length;
  if (!rangeIsFree(markerStart, markerEnd, claimed)) return;

  const revealRange = { from: markerStart, to: markerEnd };
  claimInlineSyntaxSpan(claimed, markerStart, markerEnd);
  const checked = /x/i.test(match[2]);
  const label = text.slice(markerEnd).trim() || 'Markdown task';
  taskCheckboxes.push({ from: markerStart, to: markerEnd, checked, label });
  addInlineRange(
    ranges,
    markerStart,
    markerEnd,
    `cm-md-inline-marker cm-md-task-marker ${checked ? 'cm-md-task-checked' : 'cm-md-task-unchecked'}`,
    revealRange,
  );
}

function delimiterCanOpenOrClose(text: string, position: number, delimiter: string) {
  if (delimiter.length > 1) return true;
  const previous = text[position - 1];
  const next = text[position + 1];
  return previous !== delimiter && next !== delimiter;
}

function collectDelimitedDecorations(
  text: string,
  delimiter: string,
  contentClassName: string,
  markerClassName: string,
  ranges: InlineDecorationRange[],
  claimed: ClaimedRange[],
) {
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const start = text.indexOf(delimiter, searchFrom);
    if (start < 0) break;
    const contentStart = start + delimiter.length;
    if (!delimiterCanOpenOrClose(text, start, delimiter)) {
      searchFrom = contentStart;
      continue;
    }

    let end = text.indexOf(delimiter, contentStart);
    while (end >= 0 && !delimiterCanOpenOrClose(text, end, delimiter)) {
      end = text.indexOf(delimiter, end + delimiter.length);
    }
    if (end < 0) break;

    const content = text.slice(contentStart, end);
    const fullEnd = end + delimiter.length;
    if (content.trim() && rangeIsFree(start, fullEnd, claimed)) {
      const revealRange = { from: start, to: fullEnd };
      claimInlineSyntaxSpan(claimed, start, fullEnd);
      addInlineRange(ranges, start, contentStart, `cm-md-inline-marker ${markerClassName}`, revealRange);
      addInlineRange(ranges, contentStart, end, contentClassName, revealRange);
      addInlineRange(ranges, end, fullEnd, `cm-md-inline-marker ${markerClassName}`, revealRange);
    }
    searchFrom = fullEnd;
  }
}

function inlineMarkdownDecorations(text: string) {
  const ranges: InlineDecorationRange[] = [];
  const claimed: ClaimedRange[] = [];
  const imagePreviews: ImagePreviewRange[] = [];
  const taskCheckboxes: TaskCheckboxRange[] = [];

  collectTaskDecorations(text, ranges, claimed, taskCheckboxes);
  collectCodeSpanDecorations(text, ranges, claimed);
  collectImageDecorations(text, ranges, claimed, imagePreviews);
  collectLinkDecorations(text, ranges, claimed);
  collectDelimitedDecorations(text, '~~', 'cm-md-strikethrough', 'cm-md-strikethrough-marker', ranges, claimed);
  collectDelimitedDecorations(text, '**', 'cm-md-strong', 'cm-md-strong-marker', ranges, claimed);
  collectDelimitedDecorations(text, '__', 'cm-md-strong', 'cm-md-strong-marker', ranges, claimed);
  collectDelimitedDecorations(text, '*', 'cm-md-emphasis', 'cm-md-emphasis-marker', ranges, claimed);
  collectDelimitedDecorations(text, '_', 'cm-md-emphasis', 'cm-md-emphasis-marker', ranges, claimed);

  return {
    imagePreviews,
    taskCheckboxes,
    ranges: ranges.sort((left, right) => left.from - right.from || left.to - right.to),
  };
}

type FencedCodeBlock = {
  startLine: number;
  endLine: number;
};

type MarkdownTableBlock = {
  startLine: number;
  endLine: number;
  from: number;
  to: number;
  rows: string[][];
};

function isTableRow(text: string) {
  const trimmed = text.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.includes('|');
}

function isTableSeparator(text: string) {
  const cells = splitTableRow(text);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function splitTableRow(text: string) {
  return text
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function escapeTableCell(cell: string) {
  return cell.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function serializeTableRows(rows: string[][]) {
  const [header = [], ...bodyRows] = rows;
  const normalizedHeader = header.length > 0 ? header : [''];
  const columnCount = Math.max(1, normalizedHeader.length, ...bodyRows.map((row) => row.length));
  const normalizeRow = (row: string[]) => Array.from({ length: columnCount }, (_, index) => escapeTableCell(row[index] ?? ''));
  const headerCells = normalizeRow(normalizedHeader);
  const separatorCells = Array.from({ length: columnCount }, () => '---');
  const serializedRows = [headerCells, separatorCells, ...bodyRows.map(normalizeRow)];
  return serializedRows.map((row) => `| ${row.join(' | ')} |`).join('\n');
}

function withEditedTableCell(rows: string[][], rowIndex: number, columnIndex: number, value: string) {
  return rows.map((row, currentRowIndex) => {
    const nextRow = [...row];
    if (currentRowIndex === rowIndex) nextRow[columnIndex] = value;
    return nextRow;
  });
}

class TablePreviewWidget extends WidgetType {
  constructor(
    private readonly rows: string[][],
    private readonly from: number,
    private readonly to: number,
  ) {
    super();
  }

  eq(other: TablePreviewWidget) {
    return JSON.stringify(other.rows) === JSON.stringify(this.rows) && other.from === this.from && other.to === this.to;
  }

  private replaceTable(view: EditorView, rows: string[][]) {
    view.dispatch({ changes: { from: this.from, to: this.to, insert: serializeTableRows(rows) } });
  }

  private addRow(view: EditorView) {
    const columnCount = Math.max(1, this.rows[0]?.length ?? 1);
    this.replaceTable(view, [...this.rows, Array.from({ length: columnCount }, () => '')]);
  }

  private addColumn(view: EditorView) {
    this.replaceTable(view, this.rows.map((row) => [...row, '']));
  }

  private removeColumn(view: EditorView, columnIndex = Math.max(0, (this.rows[0]?.length ?? 1) - 1)) {
    const columnCount = Math.max(1, this.rows[0]?.length ?? 1);
    if (columnCount <= 1) return;
    this.replaceTable(
      view,
      this.rows.map((row) => row.filter((_, currentColumnIndex) => currentColumnIndex !== columnIndex)),
    );
  }

  private removeRow(view: EditorView, rowIndex: number) {
    if (rowIndex <= 0) return;
    this.replaceTable(view, this.rows.filter((_, currentRowIndex) => currentRowIndex !== rowIndex));
  }

  private focusSiblingCell(input: HTMLInputElement, direction: 1 | -1) {
    const wrapper = input.closest('.cm-md-table-preview');
    const inputs = Array.from(wrapper?.querySelectorAll<HTMLInputElement>('.cm-md-table-cell-input') ?? []);
    const currentIndex = inputs.indexOf(input);
    const nextInput = inputs[currentIndex + direction];
    nextInput?.focus();
    nextInput?.select();
  }

  toDOM(view: EditorView) {
    const wrapper = document.createElement('span');
    wrapper.className = 'cm-md-table-preview cm-md-table-editable-preview';

    const toolbar = document.createElement('span');
    toolbar.className = 'cm-md-table-toolbar';
    const addRowButton = document.createElement('button');
    addRowButton.type = 'button';
    addRowButton.textContent = '+ 行';
    addRowButton.setAttribute('aria-label', '添加表格行');
    addRowButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.addRow(view);
    });
    const addColumnButton = document.createElement('button');
    addColumnButton.type = 'button';
    addColumnButton.textContent = '+ 列';
    addColumnButton.setAttribute('aria-label', '添加表格列');
    addColumnButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.addColumn(view);
    });
    const removeColumnButton = document.createElement('button');
    removeColumnButton.type = 'button';
    removeColumnButton.textContent = '- 列';
    removeColumnButton.setAttribute('aria-label', '删除表格列');
    removeColumnButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.removeColumn(view);
    });
    toolbar.append(addRowButton, addColumnButton, removeColumnButton);
    wrapper.appendChild(toolbar);

    const table = document.createElement('table');
    const [header = [], ...bodyRows] = this.rows;

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    header.forEach((cell, columnIndex) => {
      const th = document.createElement('th');
      const headerCell = document.createElement('span');
      headerCell.className = 'cm-md-table-header-cell';
      headerCell.appendChild(this.cellInput(view, 0, columnIndex, cell, 'header'));
      if (header.length > 1) {
        const deleteColumnButton = document.createElement('button');
        deleteColumnButton.type = 'button';
        deleteColumnButton.className = 'cm-md-table-inline-control';
        deleteColumnButton.textContent = '×';
        deleteColumnButton.setAttribute('aria-label', `删除表格第 ${columnIndex + 1} 列`);
        deleteColumnButton.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.removeColumn(view, columnIndex);
        });
        headerCell.appendChild(deleteColumnButton);
      }
      th.appendChild(headerCell);
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    bodyRows.forEach((row, bodyRowIndex) => {
      const tr = document.createElement('tr');
      const rowIndex = bodyRowIndex + 1;
      for (let columnIndex = 0; columnIndex < header.length; columnIndex += 1) {
        const td = document.createElement('td');
        if (columnIndex === 0) {
          const rowCell = document.createElement('span');
          rowCell.className = 'cm-md-table-row-cell';
          rowCell.appendChild(this.cellInput(view, rowIndex, columnIndex, row[columnIndex] ?? '', 'body'));
          const deleteRowButton = document.createElement('button');
          deleteRowButton.type = 'button';
          deleteRowButton.className = 'cm-md-table-inline-control';
          deleteRowButton.textContent = '×';
          deleteRowButton.setAttribute('aria-label', `删除表格第 ${rowIndex} 行`);
          deleteRowButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.removeRow(view, rowIndex);
          });
          rowCell.appendChild(deleteRowButton);
          td.appendChild(rowCell);
        } else {
          td.appendChild(this.cellInput(view, rowIndex, columnIndex, row[columnIndex] ?? '', 'body'));
        }
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrapper.appendChild(table);
    return wrapper;
  }

  private cellInput(view: EditorView, rowIndex: number, columnIndex: number, value: string, kind: 'header' | 'body') {
    const input = document.createElement('input');
    input.className = 'cm-md-table-cell-input';
    input.value = value;
    input.setAttribute(
      'aria-label',
      kind === 'header' ? `编辑表格表头第 ${columnIndex + 1} 列` : `编辑表格第 ${rowIndex} 行第 ${columnIndex + 1} 列`,
    );
    input.addEventListener('input', (event) => {
      const nextValue = event.currentTarget instanceof HTMLInputElement ? event.currentTarget.value : '';
      this.replaceTable(view, withEditedTableCell(this.rows, rowIndex, columnIndex, nextValue));
    });
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Tab') {
        event.preventDefault();
        this.focusSiblingCell(input, event.shiftKey ? -1 : 1);
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        this.addRow(view);
      }
    });
    return input;
  }

  ignoreEvent() {
    return true;
  }
}

function fencedCodeBlocks(view: EditorView): FencedCodeBlock[] {
  const blocks: FencedCodeBlock[] = [];
  let openBlock: { startLine: number; marker: string } | null = null;

  for (let lineNumber = 1; lineNumber <= view.state.doc.lines; lineNumber += 1) {
    const text = view.state.doc.line(lineNumber).text.trim();
    const fence = /^(?<marker>```|~~~)/.exec(text);
    if (!fence?.groups?.marker) continue;

    if (!openBlock) {
      openBlock = { startLine: lineNumber, marker: fence.groups.marker };
      continue;
    }

    if (fence.groups.marker === openBlock.marker) {
      blocks.push({ startLine: openBlock.startLine, endLine: lineNumber });
      openBlock = null;
    }
  }

  if (openBlock) {
    blocks.push({ startLine: openBlock.startLine, endLine: view.state.doc.lines });
  }

  return blocks;
}

function codeBlockForLine(lineNumber: number, blocks: FencedCodeBlock[]) {
  return blocks.find((block) => lineNumber >= block.startLine && lineNumber <= block.endLine) ?? null;
}

function markdownTableBlocks(view: EditorView, codeBlocks: FencedCodeBlock[]): MarkdownTableBlock[] {
  const blocks: MarkdownTableBlock[] = [];
  for (let lineNumber = 1; lineNumber <= view.state.doc.lines - 1; lineNumber += 1) {
    if (codeBlockForLine(lineNumber, codeBlocks)) continue;
    const headerLine = view.state.doc.line(lineNumber).text;
    const separatorLine = view.state.doc.line(lineNumber + 1).text;
    if (!isTableRow(headerLine) || !isTableSeparator(separatorLine)) continue;

    const headerLineRef = view.state.doc.line(lineNumber);
    let endLine = lineNumber + 1;
    const rows = [splitTableRow(headerLine)];
    for (let bodyLineNumber = lineNumber + 2; bodyLineNumber <= view.state.doc.lines; bodyLineNumber += 1) {
      const bodyLine = view.state.doc.line(bodyLineNumber).text;
      if (!isTableRow(bodyLine)) break;
      rows.push(splitTableRow(bodyLine));
      endLine = bodyLineNumber;
    }
    const endLineRef = view.state.doc.line(endLine);
    blocks.push({ startLine: lineNumber, endLine, from: headerLineRef.from, to: endLineRef.to, rows });
    lineNumber = endLine;
  }
  return blocks;
}

function tableBlockForLine(lineNumber: number, blocks: MarkdownTableBlock[]) {
  return blocks.find((block) => lineNumber >= block.startLine && lineNumber <= block.endLine) ?? null;
}

function cursorIsInsideRange(cursorOffset: number, range: { from?: number; to?: number }) {
  if (range.from === undefined || range.to === undefined) return false;
  return cursorOffset >= range.from && cursorOffset <= range.to;
}

function buildLivePreviewDecorations(view: EditorView) {
  const builder = new RangeSetBuilder<Decoration>();
  const activeSelectionHead = view.state.selection.main.head;
  const activeLine = view.state.doc.lineAt(activeSelectionHead);
  const activeLineNumber = activeLine.number;
  const activeLineCursorOffset = activeSelectionHead - activeLine.from;
  const codeBlocks = fencedCodeBlocks(view);
  const activeCodeBlock = codeBlockForLine(activeLineNumber, codeBlocks);
  const tableBlocks = markdownTableBlocks(view, codeBlocks);
  const activeTableBlock = tableBlockForLine(activeLineNumber, tableBlocks);

  for (const { from, to } of view.visibleRanges) {
    for (let position = from; position <= to; ) {
      const line = view.state.doc.lineAt(position);
      let classes = markdownLineClasses(line.text);
      const isActiveLine = line.number === activeLineNumber;
      const codeBlock = codeBlockForLine(line.number, codeBlocks);
      if (codeBlock) {
        const isFenceLine = line.number === codeBlock.startLine || line.number === codeBlock.endLine;
        const isActiveCodeBlock = activeCodeBlock === codeBlock;
        classes = classes.filter((className) => className !== 'cm-md-paragraph');
        classes.push(
          'cm-md-code-block',
          isFenceLine ? 'cm-md-code-fence-marker' : 'cm-md-code-block-body',
          isActiveCodeBlock ? 'cm-md-code-block-active' : 'cm-md-code-block-inactive',
        );
      }
      const tableBlock = tableBlockForLine(line.number, tableBlocks);
      if (tableBlock) {
        const isActiveTableBlock = activeTableBlock === tableBlock;
        classes = classes.filter((className) => className !== 'cm-md-paragraph');
        classes.push(
          'cm-md-table-block',
          isActiveTableBlock ? 'cm-md-table-block-active' : 'cm-md-table-block-inactive',
          isActiveTableBlock ? 'cm-md-table-visible-source' : 'cm-md-table-hidden-source',
        );
      }
      if (isActiveLine) classes.push('cm-md-active-line');

      if (classes.length > 0) {
        builder.add(line.from, line.from, Decoration.line({ class: classes.join(' ') }));
      }

      const listMarker = listMarkerRange(line.text);
      if (listMarker) {
        const markerIsActive = isActiveLine && cursorIsInsideRange(activeLineCursorOffset, listMarker);
        if (!markerIsActive) {
          builder.add(
            line.from + listMarker.from,
            line.from + listMarker.from,
            Decoration.widget({
              side: -1,
              widget: new ListMarkerWidget(listMarker.level, listMarker.ordered),
            }),
          );
        }
        builder.add(
          line.from + listMarker.from,
          line.from + listMarker.to,
          Decoration.mark({
            class: `cm-md-list-marker cm-md-list-level-${listMarker.level} ${markerIsActive ? 'cm-md-active-marker' : 'cm-md-inactive-marker'}`,
          }),
        );
      }

      const headingMarker = headingMarkerRange(line.text);
      if (headingMarker) {
        builder.add(
          line.from + headingMarker.from,
          line.from + headingMarker.to,
          Decoration.mark({
            class: `cm-md-syntax-marker cm-md-heading-marker ${isActiveLine ? 'cm-md-active-marker' : 'cm-md-inactive-marker'}`,
          }),
        );
      }

      const inlineDecorations = inlineMarkdownDecorations(line.text);
      for (const inlineRange of inlineDecorations.ranges) {
        const taskCheckbox = inlineDecorations.taskCheckboxes.find(
          (checkbox) => checkbox.from === inlineRange.from && checkbox.to === inlineRange.to,
        );
        if (!isActiveLine && taskCheckbox) {
          const absoluteFrom = line.from + taskCheckbox.from;
          const absoluteTo = line.from + taskCheckbox.to;
          builder.add(
            absoluteFrom,
            absoluteFrom,
            Decoration.widget({
              side: -1,
              widget: new TaskCheckboxWidget(absoluteFrom, absoluteTo, taskCheckbox.checked, taskCheckbox.label),
            }),
          );
        }

        const revealInlineSyntax = isActiveLine && cursorIsInsideRange(activeLineCursorOffset, {
          from: inlineRange.revealFrom,
          to: inlineRange.revealTo,
        });
        let className = inlineRange.className;
        if (className.includes('cm-md-inline-marker')) {
          className = `${className} ${revealInlineSyntax ? 'cm-md-active-marker' : 'cm-md-inactive-marker'}`;
        }
        if (className.includes('cm-md-link-destination') || className.includes('cm-md-image-destination')) {
          className = `${className} ${revealInlineSyntax ? 'cm-md-active-destination' : 'cm-md-inactive-destination'}`;
        }
        builder.add(
          line.from + inlineRange.from,
          line.from + inlineRange.to,
          Decoration.mark({ class: className }),
        );
      }

      if (tableBlock && activeTableBlock !== tableBlock && line.number === tableBlock.startLine) {
        builder.add(
          line.to,
          line.to,
          Decoration.widget({
            side: 1,
            widget: new TablePreviewWidget(tableBlock.rows, tableBlock.from, tableBlock.to),
          }),
        );
      }

      if (!isActiveLine) {
        for (const imagePreview of inlineDecorations.imagePreviews) {
          builder.add(
            line.from + imagePreview.position,
            line.from + imagePreview.position,
            Decoration.widget({
              side: 1,
              widget: new ImagePreviewWidget(imagePreview.src, imagePreview.alt),
            }),
          );
        }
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
  const pendingEmittedContentsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const extensions = useMemo(
    () =>
      createExtensions((nextContent) => {
        pendingEmittedContentsRef.current.add(nextContent);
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

    if (pendingEmittedContentsRef.current.has(content)) {
      pendingEmittedContentsRef.current.delete(content);
      return;
    }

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
