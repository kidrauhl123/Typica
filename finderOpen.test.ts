// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('macOS Finder/Open With handling', () => {
  const source = readFileSync(new URL('./src-tauri/src/main.rs', import.meta.url), 'utf8');

  it('handles macOS opened URLs through the Tauri run loop', () => {
    expect(source).toContain('RunEvent::Opened');
    expect(source).toContain('handle_opened_urls');
  });

  it('persists an opened document until the frontend asks for it', () => {
    expect(source).toContain('PendingOpenedDocument');
    expect(source).toContain('take_pending_opened_markdown_file');
  });
});
