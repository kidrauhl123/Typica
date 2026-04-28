# MarkdownPreview 产品简报

## 一句话

MarkdownPreview 是一个轻量 Markdown 阅读器：双击 `.md` 文件，即刻获得接近 PDF / Preview.app 的阅读体验。

## 目标用户

- 已经使用 Obsidian / VS Code / Cursor，但只想快速查看 Markdown 文件的人
- 经常阅读 README、技术文档、AI 输出、项目说明的人
- 不想打开重型知识库或编辑器的人

## 非目标

- 第一版不做知识库
- 第一版不做双链笔记
- 第一版不追求 Typora 级所见即所得编辑
- 第一版不做复杂同步、账号体系、云端存储

## 核心体验

1. 双击 `.md` 文件打开
2. 默认只读、排版漂亮
3. 支持本地图片、代码块、表格、任务列表
4. 左侧或浮动目录快速跳转
5. 文件变更时自动刷新
6. 记住窗口大小、主题、阅读位置

## 差异化

- 比 Obsidian 轻
- 比 VS Code / Cursor 更像阅读器
- 比 Typora 更聚焦阅读
- 比 Marked 2 更跨平台、更现代

## MVP 功能清单

### P0

- 打开本地 `.md` 文件
- Markdown 渲染
- 相对路径图片解析
- 代码高亮
- 主题切换
- macOS 打包

### P1

- 文档目录
- 最近文件
- 文件监听自动刷新
- 导出 PDF / HTML
- Mermaid
- KaTeX

### P2

- Quick Look / Finder 预览插件
- 设置为 `.md` 默认打开方式
- Windows / Linux 打包
- 简单源码查看模式

## 技术方案草案

优先考虑：Tauri + React + TypeScript。

原因：

- 比 Electron 更轻
- Web Markdown 渲染生态成熟
- 桌面文件系统能力足够
- 后续跨平台成本较低

## 待定问题

- 产品名是否继续叫 MarkdownPreview
- markdown-it vs unified/remark
- 是否第一版就支持 Mermaid / KaTeX
- 是否只做 macOS，还是从一开始跨平台
