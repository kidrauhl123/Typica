export type MarkdownDocument = {
  path: string | null;
  fileName: string;
  baseDir: string | null;
  content: string;
  modifiedAtMs?: number | null;
  isSample: boolean;
};

export type TocItem = {
  id: string;
  text: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
};

export type ThemeName = 'light' | 'dark';
