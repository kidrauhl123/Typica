export const MAX_MARKDOWN_BYTES = 10 * 1024 * 1024;

const MARKDOWN_EXTENSIONS = new Set(['md', 'markdown', 'mdown', 'mkd']);

type FileLike = {
  name: string;
  size: number;
};

export function getFileExtension(pathOrName: string) {
  const fileName = pathOrName.split(/[\\/]/).pop() ?? pathOrName;
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === fileName.length - 1) return '';
  return fileName.slice(dotIndex + 1).toLowerCase();
}

export function isMarkdownFileName(pathOrName: string) {
  return MARKDOWN_EXTENSIONS.has(getFileExtension(pathOrName));
}

export function chooseFirstMarkdownPath(paths: readonly string[]) {
  return paths.find(isMarkdownFileName) ?? null;
}

export function getMarkdownFileValidationError(file: FileLike) {
  if (!isMarkdownFileName(file.name)) {
    return '请选择 .md、.markdown、.mdown 或 .mkd Markdown 文件';
  }

  if (file.size > MAX_MARKDOWN_BYTES) {
    return '文件过大：当前版本最多打开 10 MB 的 Markdown 文件';
  }

  return null;
}
