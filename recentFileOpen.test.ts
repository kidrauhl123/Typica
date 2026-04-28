import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const mainSource = readFileSync('src-tauri/src/main.rs', 'utf8');

describe('recent file native reopen support', () => {
  it('keeps a dedicated Rust command for reopening recent markdown paths safely', () => {
    expect(mainSource).toContain('open_recent_markdown_file');
    expect(mainSource).toMatch(/open_recent_markdown_file\([^)]*path: String/);
    expect(mainSource).toContain('read_selected_markdown_file(PathBuf::from(path))');
  });
});
