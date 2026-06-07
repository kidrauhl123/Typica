// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('desktop bundle/runtime configuration', () => {
  it('runs frontend tests without Node experimental Web Storage shadowing jsdom localStorage', () => {
    const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

    expect(packageJson.scripts.test).toContain('NODE_OPTIONS="${NODE_OPTIONS:-} --no-experimental-webstorage"');
    expect(packageJson.scripts.test).toContain('vitest run');
  });

  it('runs native Rust tests in an isolated Cargo target directory', () => {
    const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

    expect(packageJson.scripts['test:tauri']).toContain('CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-/tmp/typica-cargo-target}"');
    expect(packageJson.scripts['test:tauri']).toContain('cargo test --manifest-path src-tauri/Cargo.toml');
  });

  it('uses a quiet spinner-only boot fallback instead of prominent loading copy', () => {
    const indexHtml = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

    expect(indexHtml).toContain('boot-spinner');
    expect(indexHtml).toContain('aria-label="Typica 正在启动"');
    expect(indexHtml).not.toContain('Typica 正在启动…</h1>');
    expect(indexHtml).not.toContain('如果这行文字一直存在');
  });

  it('uses an inline favicon so browser smoke tests do not report a missing favicon resource', () => {
    const indexHtml = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

    expect(indexHtml).toContain('rel="icon"');
    expect(indexHtml).toContain('data:image/svg+xml');
  });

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

  it('keeps native file drops available to the app-level HTML5 drop handlers', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
    const mainWindow = tauriConfig.app.windows.find((window: { label?: string }) => window.label === 'main');

    expect(mainWindow?.dragDropEnabled).toBe(false);
  });

  it('builds a drag-to-Applications macOS DMG installer', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));

    expect(tauriConfig.bundle.targets).toEqual(expect.arrayContaining(['app', 'dmg']));
  });

  it('ad-hoc signs macOS app bundles so local release artifacts verify cleanly', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));

    expect(tauriConfig.bundle.macOS.signingIdentity).toBe('-');
  });

  it('registers Markdown file associations for Finder and Open With', () => {
    const tauriConfig = JSON.parse(readFileSync(new URL('./src-tauri/tauri.conf.json', import.meta.url), 'utf8'));

    expect(tauriConfig.bundle.fileAssociations).toEqual([
      expect.objectContaining({
        ext: ['md', 'markdown', 'mdown', 'mkd'],
        name: 'Markdown document',
        role: 'Editor',
        rank: 'Default',
        contentTypes: ['com.zuiyou.typica.markdown', 'net.daringfireball.markdown', 'public.plain-text'],
        exportedType: {
          identifier: 'com.zuiyou.typica.markdown',
          conformsTo: ['public.text', 'public.data'],
        },
      }),
    ]);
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
