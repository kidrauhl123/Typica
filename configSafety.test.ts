// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('desktop bundle/runtime configuration', () => {
  it('builds frontend assets with relative paths for packaged Tauri app', () => {
    const viteConfig = readFileSync(new URL('./vite.config.ts', import.meta.url), 'utf8');

    expect(viteConfig).toContain("base: './'");
  });

  it('explicitly loads index.html into the main Tauri WebView window', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
    const [mainWindow] = tauriConfig.app.windows;

    expect(mainWindow.label).toBe('main');
    expect(mainWindow.url).toBe('index.html');
    expect(mainWindow.create).not.toBe(false);
  });

  it('lets the frontend receive real HTML5 file drops in the WebView', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
    const [mainWindow] = tauriConfig.app.windows;

    expect(mainWindow.dragDropEnabled).toBe(false);
  });

  it('uses a loopback dev URL that macOS WKWebView can resolve consistently', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));

    expect(tauriConfig.build.devUrl).toBe('http://127.0.0.1:5173');
  });

  it('allows the exact script sources needed by packaged and dev WebViews', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
    const csp = tauriConfig.app.security.csp as string;

    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("'unsafe-inline'");
    expect(csp).toContain('http://127.0.0.1:5173');
    expect(csp).toContain('asset:');
    expect(csp).toContain('http://asset.localhost');
    expect(csp).toContain('http://tauri.localhost');
  });
});
