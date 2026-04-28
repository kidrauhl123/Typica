import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const mainSource = readFileSync('src-tauri/src/main.rs', 'utf8');
const fileApiSource = readFileSync('src/features/file/openMarkdownFile.ts', 'utf8');

describe('native markdown save support', () => {
  it('exposes a dedicated save command and registers it with Tauri', () => {
    expect(mainSource).toContain('async fn save_markdown_file');
    expect(mainSource).toContain('save_markdown_file,');
    expect(mainSource).toMatch(/save_markdown_file[\s\S]*write_markdown_file/);
  });

  it('keeps frontend saves behind the dedicated native command', () => {
    expect(fileApiSource).toContain('saveMarkdownFile');
    expect(fileApiSource).toContain("invoke<MarkdownDocument>('save_markdown_file'");
  });
});
