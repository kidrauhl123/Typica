import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const mainSource = readFileSync('src-tauri/src/main.rs', 'utf8');

describe('native file auto-refresh support', () => {
  it('exposes a dedicated refresh command that reuses the safe markdown reader', () => {
    expect(mainSource).toContain('async fn refresh_markdown_file');
    expect(mainSource).toContain('known_modified_at_ms');
    expect(mainSource).toMatch(/refresh_markdown_file[\s\S]*read_selected_markdown_file/);
    expect(mainSource).toContain('refresh_markdown_file,');
  });
});
