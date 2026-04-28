// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('drop handling', () => {
  it('does not disable HTML5 drop handlers in the Tauri runtime', () => {
    const source = readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');

    expect(source).not.toContain('if (isTauriRuntime() || !eventHasFiles(event)) return;');
    expect(source).not.toContain('if (isTauriRuntime()) return;');
    expect(source).toContain("event.dataTransfer.dropEffect = 'copy'");
  });
});
