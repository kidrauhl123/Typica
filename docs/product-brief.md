# MarkdownPreview 产品简报

## 一句话

MarkdownPreview 是一个 **Typora 式高颜值 Markdown 阅读器**：打开 `.md` 文件后，立刻获得漂亮、克制、沉浸、接近排版成品的阅读体验。

## 重要修正

之前“像 Preview.app 一样打开 Markdown”的表述太工具化了，不够准确。

真正目标应该是：

> 不是只做一个能看的 Markdown Viewer，而是做一个默认就很好看的 Markdown Reader。

它应该继承 Typora 最吸引人的部分：

- 干净的正文宽度
- 舒服的字体层级
- 好看的标题间距
- 优雅的代码块
- 低干扰 UI
- 打开文档后像在读一篇排版好的文章

但暂时不复刻 Typora 最难的部分：

- 所见即所得编辑器
- Markdown AST 与富文本光标映射
- 复杂表格编辑
- 实时富文本输入体验

第一阶段先做：

> Typora 的审美 + 轻量阅读器的速度。

## 目标用户

- 已经使用 Obsidian / VS Code / Cursor，但只是想漂亮地查看 Markdown 文件的人
- 经常阅读 AI 输出、README、技术文档、项目说明、长文草稿的人
- 喜欢 Typora 的排版，但不一定需要完整编辑器的人
- 不想每次看 Markdown 都打开重型知识库或 IDE 的人

## 非目标

- 第一版不做知识库
- 第一版不做双链笔记
- 第一版不做云同步
- 第一版不做账号体系
- 第一版不追求 Typora 级 WYSIWYG 编辑
- 第一版不做 IDE 风格侧边栏和复杂工作区

## 核心体验

1. 双击 `.md` 文件打开
2. 文档居中显示，正文宽度合适
3. 默认主题就非常好看
4. 标题、列表、引用、代码块、表格都有精致样式
5. 目录可以呼出，但默认不抢视觉焦点
6. 文件变更时自动刷新
7. 记住主题、窗口大小、阅读位置

## 产品判断标准

如果用户打开一个普通 README 后感觉：

> “这不就是网页预览吗？”

那就是失败。

如果用户打开一个普通 Markdown 后感觉：

> “这个文档突然像排版过一样。”

那才是正确方向。

## 差异化

- 比 Obsidian 更轻、更不知识库
- 比 VS Code / Cursor 更漂亮、更像阅读器
- 比普通 Markdown Preview 更有排版审美
- 比 Typora 更聚焦阅读、更少打扰
- 比 Marked 2 更现代、更可能跨平台

## MVP 功能清单

### P0：必须做到，否则不像产品

- 本地 `.md` 文件打开
- Typora-like 默认排版主题
- 浅色主题：纸张感、舒服正文、精致标题
- 深色主题：不是纯黑，而是柔和、适合阅读
- 代码高亮，代码块视觉足够精致
- 相对路径图片
- 表格、引用、任务列表、分割线的高级样式
- 自动刷新
- macOS App 打包

### P1：增强阅读体验

- 文档目录
- 最近文件
- 阅读位置恢复
- Mermaid
- KaTeX
- 导出 PDF / HTML
- 多套主题：Classic / Paper / Minimal / Dark

### P2：高级体验

- Quick Look / Finder 预览插件
- 设置为 `.md` 默认打开方式
- Windows / Linux 打包
- 简单源码查看模式
- 极简编辑模式，但不急着做 Typora 级编辑器

## 技术方案草案

优先考虑：Tauri + React + TypeScript。

原因：

- 比 Electron 更轻
- Web Markdown 渲染生态成熟
- CSS 可以精细控制 Typora-like 排版
- 后续可以做多主题系统
- 跨平台成本较低

## 主题系统方向

不要只做“浅色/深色”，而是做内容排版主题。

候选主题：

1. **Classic**：接近 Typora 默认风格，干净、通用
2. **Paper**：更像阅读长文，有纸张感和柔和背景
3. **Mono**：偏技术文档，代码和正文都更克制
4. **Ink Dark**：深色阅读，不刺眼，不像 IDE

## 待定问题

- 产品名是否继续叫 MarkdownPreview，还是换一个更有审美感的名字
- 第一套主题具体参考 Typora / Notion / Apple / Mintlify 哪一类
- markdown-it vs unified/remark
- 是否第一版就支持 Mermaid / KaTeX
- 是否只做 macOS，还是从一开始跨平台
