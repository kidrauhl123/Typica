// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CodeBlock } from './CodeBlock';

describe('CodeBlock startup compatibility', () => {
  it('does not import Shiki chunks during app startup on macOS WKWebView', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/features/markdown/CodeBlock.tsx'), 'utf8');

    expect(source).not.toContain("import('shiki/core')");
    expect(source).not.toContain("import('shiki/engine/javascript')");
    expect(source).not.toContain("@shikijs/langs");
  });
});

describe('CodeBlock copy button', () => {
  it('copies the raw fenced code text from the code card', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<CodeBlock code="const ok = true;" language="ts" theme="light" />);

    fireEvent.click(screen.getByRole('button', { name: '复制代码' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('const ok = true;'));
    expect(await screen.findByText('已复制')).toBeInTheDocument();
  });
});
