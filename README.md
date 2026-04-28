# MarkdownPreview

一个 **Typora 式高颜值 Markdown 阅读器**：双击 `.md` 文件，直接进入漂亮、克制、沉浸的排版阅读体验。

## 产品定位

第一版不是知识库，也不是工程师工具外壳；核心目标改成：

> 像 Typora 那样把 Markdown 渲染得很好看，但默认更轻、更安静、更偏阅读。

也就是说，我们不只是“能打开 Markdown”，而是要让 Markdown 文件打开后有一种：

- 像排版过的文章
- 像精致技术文档
- 像 Typora 的阅读/预览状态
- 不像 IDE、不像普通网页、不像粗糙 README preview

## 产品原则

1. **颜值是 P0，不是锦上添花**
2. **排版优先于功能堆叠**
3. **默认打开就好看，不需要用户调一堆设置**
4. **保持轻量，但不能显得廉价**
5. **阅读体验优先，编辑能力可以后置**

## MVP 目标

- 快速打开本地 Markdown 文件
- Typora 风格的精致排版主题
- GitHub Flavored Markdown
- 本地相对路径图片
- 漂亮的代码块与行内代码
- 深色 / 浅色主题
- 目录导航，但不能破坏沉浸感
- 监听文件变化自动刷新
- 最近打开文件
- macOS App 打包

## 视觉关键词

- Typora-like
- editorial
- quiet luxury
- paper-like
- clean typography
- reading first
- beautiful defaults

## 推荐技术栈草案

- Tauri
- React
- TypeScript
- markdown-it 或 unified/remark
- Shiki
- KaTeX
- Mermaid
- CSS theme token system

## 当前阶段

产品准备期：确定 **Typora 式高颜值阅读器** 的视觉方向、MVP 范围、主题系统与项目骨架。
