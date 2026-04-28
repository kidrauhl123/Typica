const externalPattern = /^(https?:|data:|blob:|file:|tauri:)/i;
const absolutePathPattern = /^(\/|[a-zA-Z]:[\\/])/;

export function resolveMarkdownImageSrc(
  src: string | undefined,
  baseDir: string | null,
  convertFileSrc: (path: string) => string = (path) => path,
): string | undefined {
  if (!src) return src;
  if (externalPattern.test(src)) return src;
  if (!baseDir) return src;

  const normalized = src.replace(/^\.\//, '');
  const absolutePath = absolutePathPattern.test(normalized)
    ? normalized
    : `${baseDir.replace(/[\\/]$/, '')}/${normalized}`;

  return convertFileSrc(absolutePath);
}
