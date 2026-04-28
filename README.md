# MarkdownPreview

一个轻量、通用、像 Preview.app 一样打开 Markdown 的桌面阅读器。

## 产品定位

不是另一个 Obsidian，也不是完整复刻 Typora；第一阶段专注于：

> 双击 `.md` 文件，就像打开 PDF 一样舒服阅读。

## MVP 目标

- 快速打开本地 Markdown 文件
- 漂亮、稳定的 Markdown 渲染
- GitHub Flavored Markdown
- 本地相对路径图片
- 代码高亮
- 深色 / 浅色主题
- 目录导航
- 监听文件变化自动刷新
- 最近打开文件
- macOS App 打包

## 推荐技术栈草案

- Tauri
- React
- TypeScript
- markdown-it 或 unified/remark
- Shiki
- KaTeX
- Mermaid

## 当前阶段

产品准备期：确定定位、MVP 范围、技术选型与项目骨架。
