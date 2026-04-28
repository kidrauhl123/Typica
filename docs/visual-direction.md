# Visual Direction

## 核心目标

MarkdownPreview 的视觉目标不是“渲染 Markdown”，而是：

> 把普通 Markdown 文件自动排成一篇漂亮文章。

参考 Typora 的吸引力：打开文件后几乎没有 UI 噪音，用户看到的是内容本身，而且内容默认就好看。

## 视觉基准

### 应该像

- Typora 的阅读/预览体验
- 精致的技术博客文章
- Apple / Notion / Mintlify 式克制排版
- 干净、安静、可长时间阅读的文档页面

### 不应该像

- VS Code Markdown Preview
- GitHub README 原始预览
- 后台管理系统
- IDE 插件页面
- 普通 Electron 壳应用

## 默认浅色主题：Classic Paper

### 整体感觉

- 背景不是纯白，而是非常轻微的暖白
- 正文区域像一张干净纸面，但不要明显卡片化
- 字体层级清晰，但不夸张
- 内容宽度收敛，不能铺满屏幕

### 建议 token

```css
:root {
  --app-bg: #f7f4ef;
  --page-bg: #fffdf8;
  --text-primary: #24211d;
  --text-secondary: #6f675d;
  --text-muted: #9a9186;
  --border-subtle: #e8dfd2;
  --accent: #8f5f32;
  --code-bg: #f3eee7;
  --blockquote-bg: #f8f1e8;
  --selection: #ead7bd;
}
```

### 正文排版

```css
.markdown-body {
  max-width: 760px;
  margin: 0 auto;
  padding: 72px 48px 96px;
  font-family: ui-serif, 'New York', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif;
  font-size: 17px;
  line-height: 1.78;
  color: var(--text-primary);
}
```

中文正文可以考虑：

```css
font-family:
  'LXGW WenKai Screen',
  'Songti SC',
  'Noto Serif CJK SC',
  serif;
```

但默认不要强依赖外部字体。第一版可以使用系统字体，后续内置可选字体。

## 标题风格

标题要有 Typora 那种“文章已经排好版”的感觉。

```css
h1 {
  font-size: 2.35rem;
  line-height: 1.18;
  letter-spacing: -0.035em;
  margin: 0 0 2rem;
  font-weight: 700;
}

h2 {
  font-size: 1.55rem;
  margin-top: 3.2rem;
  margin-bottom: 1rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid var(--border-subtle);
}

h3 {
  font-size: 1.18rem;
  margin-top: 2.2rem;
  margin-bottom: 0.75rem;
}
```

## 代码块

代码块不能像默认 `<pre>`，必须像产品设计过。

```css
pre {
  margin: 1.6rem 0;
  padding: 1.15rem 1.25rem;
  border-radius: 14px;
  background: var(--code-bg);
  border: 1px solid var(--border-subtle);
  overflow: auto;
  font-family: 'SF Mono', 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.88rem;
  line-height: 1.65;
}

code:not(pre code) {
  padding: 0.16em 0.36em;
  border-radius: 6px;
  background: var(--code-bg);
  font-size: 0.88em;
}
```

## 引用块

引用要有高级感，不要只是左边一条粗线。

```css
blockquote {
  margin: 1.8rem 0;
  padding: 1rem 1.25rem;
  border-left: 3px solid var(--accent);
  border-radius: 0 12px 12px 0;
  background: var(--blockquote-bg);
  color: var(--text-secondary);
}
```

## 表格

表格要像文档产品，而不是浏览器默认表格。

```css
table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin: 1.6rem 0;
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  overflow: hidden;
}

th {
  background: #f5efe6;
  font-weight: 650;
}

th, td {
  padding: 0.7rem 0.9rem;
  border-bottom: 1px solid var(--border-subtle);
}
```

## UI Chrome

阅读器的 UI 要隐藏在内容后面。

- 默认只显示内容
- 顶部工具栏要极轻，最好可以自动淡出
- 目录是辅助，不应长期占据强视觉权重
- 窗口边框、标题栏要尽量原生或极简

## 深色主题：Ink Dark

深色不能是 IDE 黑，也不能像代码编辑器。应该像夜间阅读。

```css
[data-theme='dark'] {
  --app-bg: #171615;
  --page-bg: #1f1d1a;
  --text-primary: #eee7dc;
  --text-secondary: #beb3a5;
  --text-muted: #81786d;
  --border-subtle: #36312b;
  --accent: #d19a66;
  --code-bg: #28241f;
  --blockquote-bg: #27221d;
  --selection: #5a422b;
}
```

## 验收标准

拿一份普通 README 测试：

- 如果看起来像 GitHub Preview：失败
- 如果看起来像 VS Code 插件：失败
- 如果看起来像一篇排好版的文章：通过
- 如果用户第一反应是“这打开后就很好看”：通过

## 第一版优先级

1. 默认主题必须好看
2. 正文宽度、字体、行高必须舒服
3. 代码块、引用、表格必须精致
4. UI chrome 必须低干扰
5. 再做目录、Mermaid、KaTeX 等功能
