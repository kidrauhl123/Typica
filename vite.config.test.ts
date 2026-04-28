// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Vite config for Tauri bundle', () => {
  it('uses relative asset paths so the packaged app can load JS and CSS', () => {
    const config = readFileSync(new URL('./vite.config.ts', import.meta.url), 'utf8');

    expect(config).toContain("base: './'");
  });
});
