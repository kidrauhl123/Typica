import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Tauri asset protocol configuration', () => {
  it('enables local asset URLs for Markdown image previews', () => {
    const config = JSON.parse(readFileSync(join(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8'));

    expect(config.app.security.assetProtocol).toMatchObject({ enable: true });
    expect(config.app.security.assetProtocol.scope).toEqual(expect.arrayContaining(['$HOME/**']));
    expect(config.app.security.csp).toContain('img-src');
    expect(config.app.security.csp).toContain('asset:');
  });
});
