export const sampleMarkdown = `# MarkdownPreview

> 打开 Markdown 后，它不该像一份原始文本；它应该像一篇已经排版好的文章。

这是一个 **Typora-like Markdown Reader** 的第一版视觉原型。目标不是堆满功能，而是把最普通的 Markdown 文件渲染得漂亮、克制、适合长时间阅读。

## 为什么不是普通 Viewer？

普通 Markdown Preview 往往只是“能看”：标题变大、代码块套个灰底、表格勉强对齐。但我们要的是另一种感觉：

- 正文宽度收敛，像文章而不是网页
- 标题有呼吸感，层级清楚
- 代码块、引用、表格都像被设计过
- 深色主题柔和，不像 IDE
- UI chrome 尽量消失，让内容成为主角

## 代码块应该精致

\`inline code\` 需要轻，不应该打断阅读。代码块则应该有足够的质感：

\`\`\`ts
export type MarkdownDocument = {
  path: string | null;
  fileName: string;
  baseDir: string | null;
  content: string;
  isSample: boolean;
};

function openBeautifulMarkdown(file: MarkdownDocument) {
  return render(file.content, {
    typography: 'editorial',
    chrome: 'quiet',
    defaultTheme: 'classic-paper',
  });
}
\`\`\`

## 表格也不能廉价

| 能力 | MVP | 备注 |
| --- | --- | --- |
| 本地文件打开 | ✅ | Tauri dialog + Rust command |
| GFM 表格/任务列表 | ✅ | remark-gfm |
| Typora-like 主题 | ✅ | Classic Paper / Ink Dark |
| Mermaid / KaTeX | P1 | 保留插件位 |

## 任务列表

- [x] 默认打开就好看
- [x] 顶部工具栏低干扰
- [x] 目录不抢内容注意力
- [ ] 后续支持自动刷新和最近文件

## 引用的感觉

> 好看的 Markdown 阅读器，重点不是“支持多少语法”，而是让用户忘记自己正在看 Markdown。

## 设计原则

### 1. 颜值是 P0

如果默认主题不好看，后面的功能越多越像补救。

### 2. 克制比装饰重要

不要玻璃拟态，不要大渐变，不要多余图标。好的排版本身已经足够有力量。

### 3. 阅读优先

工具栏、目录、状态信息都应该服务于阅读，而不是把它变成另一个 IDE。

---

这份 sample 文档就是第一轮验收用例：如果它看起来像 GitHub README，我们失败；如果它像一篇排版完成的文章，我们就走在正确方向上。
`;
