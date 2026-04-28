import { describe, expect, it } from 'vitest';
import { resolveMarkdownImageSrc } from './resolveAssetUrl';

describe('resolveMarkdownImageSrc', () => {
  it('leaves external and data URLs unchanged', () => {
    expect(resolveMarkdownImageSrc('https://example.com/a.png', '/tmp')).toBe('https://example.com/a.png');
    expect(resolveMarkdownImageSrc('data:image/png;base64,abc', '/tmp')).toBe('data:image/png;base64,abc');
  });

  it('leaves relative URLs unchanged when there is no baseDir', () => {
    expect(resolveMarkdownImageSrc('./image.png', null)).toBe('./image.png');
  });

  it('resolves relative URLs against baseDir before converting', () => {
    const result = resolveMarkdownImageSrc('./assets/demo.png', '/Users/zuiyou/docs', (path) => `asset://${path}`);
    expect(result).toBe('asset:///Users/zuiyou/docs/assets/demo.png');
  });
});
