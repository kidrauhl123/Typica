# MarkdownPreview 开发日志

## 2026-04-28 13:22 CST — Typora-like Markdown 阅读器 MVP checkpoint

### 当前定位

MarkdownPreview 当前定位为 **Typora-like 高颜值 Markdown 阅读器**，不是知识库、不是 IDE 插件、也不是普通 Markdown Viewer。

核心目标：打开 `.md` 文件后，默认就像一篇排版好的文章，低干扰、轻量、适合阅读。

### 已完成

- 完成 Tauri 2 + React + TypeScript + Vite 桌面 App 骨架。
- 完成 macOS App bundle 构建。
- 完成 Markdown 渲染核心：标题、段落、列表、引用、表格、任务列表、行内代码、代码块、图片、链接、分割线。
- 使用 `react-markdown`、`remark-gfm`、`rehype-slug` 渲染 Markdown。
- 使用 Shiki 完成高质量代码高亮，并支持浅色/深色主题。
- 完成 Typora-like 阅读原型：低干扰顶部栏、居中正文、舒适正文宽度、浅色/深色阅读主题、精致表格/引用/代码块样式。
- 完成自动目录 TOC：提取标题、显示/隐藏目录、当前标题滚动高亮。
- 完成原生 Markdown 文件打开流程：Rust/Tauri 侧打开文件选择框并读取文件。
- 完成基础安全边界：限制 Markdown 扩展名、限制 10MB、检查普通文件、canonicalize 路径、用户取消安全返回。
- 完成 Tauri CSP 加固，不再使用 `csp: null`。
- 完成 Tauri v2 capability 配置。
- 完成两轮独立代码审查，第二轮通过，无阻塞安全问题和逻辑错误。
- 完成本地 Git 提交：`5539666 feat: build typora-like markdown reader mvp`。

### 验证状态

已通过：

```text
npm run check
npm run test
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
2 个测试文件通过
6 个测试通过
```

已生成 App：

```text
/Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
```

### 当前还不是完整产品

当前是可运行、可打包、可阅读 Markdown 的 MVP。它已经具备产品方向和基础体验，但还缺少日常使用所需的桌面集成能力。

### 下一阶段计划：从 MVP 变成日常可用

#### P0：打开体验

1. 拖拽打开 Markdown。
2. Finder 双击 `.md` 打开。
3. 最近文件列表。
4. 文件变化自动刷新。
5. 更好的欢迎页/空状态。

#### P1：阅读质感

1. 继续精修 Typora-like 正文排版。
2. 优化中文字体栈、标题间距、段落行高、列表缩进。
3. 增强图片展示：居中、圆角、阴影、点击放大。
4. 增强代码块：语言标签、一键复制、代码块 header。
5. 多套阅读主题：Classic / Paper / Minimal / Dark。

#### P2：Markdown 能力

1. Mermaid 图表。
2. KaTeX 数学公式。
3. Obsidian/Notion 风格 callout。
4. 当前文档搜索。
5. 打印 / 导出 PDF。

#### P3：产品化

1. 正式 App 图标。
2. 设置页面。
3. 安全和隐私设置：远程图片开关、本地图片路径限制等。
4. GitHub 仓库、tag、Release、自动构建。

### 本轮继续开发目标

下一步先做最高优先级的 **拖拽打开 Markdown**：用户把 `.md/.markdown/.mdown/.mkd` 文件拖到窗口上即可打开，并保持 Rust 侧扩展名/大小/文件类型校验。

## 2026-04-28 13:33 CST — 拖拽打开 Markdown

### 已完成

- 支持把 Markdown 文件拖入窗口后直接打开。
- Tauri 环境下使用 `getCurrentWebview().onDragDropEvent` 接收系统拖拽路径。
- Browser/dev 环境下支持 HTML5 `File` 拖拽 fallback，方便在 Vite 页面里验证。
- 新增拖拽覆盖层：拖入文件时显示“松开以打开 Markdown”。
- 支持扩展名统一为 `.md/.markdown/.mdown/.mkd`。
- 文件规则抽成 `src/features/file/markdownFileRules.ts`，统一处理扩展名、10MB 限制、拖拽多文件选择第一个 Markdown。
- 前端打开文件 fallback 也加入扩展名和 10MB 校验。
- Rust 侧新增 `open_dropped_markdown_file` command，并复用 `read_selected_markdown_file` 的 canonicalize、普通文件、扩展名、大小校验。
- Rust 文件选择器也补齐 `.mkd` 支持。

### 新增测试

- `src/features/file/markdownFileRules.test.ts`：4 个前端规则测试。
- `src-tauri/src/main.rs`：3 个 Rust 文件校验测试。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

Browser 拖拽 fallback 也已用模拟 `File` + `DataTransfer` 验证：拖入 `dropped-test.md` 后标题切换为 `Dropped Test`，无 console error。

### 下一步建议

继续做 **Finder 双击 `.md` 打开 / 作为打开方式接收外部文件**，这是让 App 从“拖进去可用”进一步变成真正 macOS Markdown 阅读器的关键。

## 2026-04-28 14:02 CST — 修复打开入口和原生拖拽反馈

### 用户反馈

用户自测发现两个直接影响可用性的问题：

- 打开 App 后不知道应该在哪里打开 Markdown 文件。
- 拖入 Markdown 文件没有明显反应。

### 根因判断

- 首屏虽然有顶部“打开 Markdown/选择文件”按钮，但它藏在低干扰工具栏里，对第一次使用的人不够明确。
- 原生拖拽依赖前端 `getCurrentWebview().onDragDropEvent` 监听，真实 App 中反馈链路不够稳；即便拖拽失败，也缺少足够明显的错误提示。

### 已修复

- 首屏新增欢迎引导卡片，明确显示：
  - “打开一个 Markdown 文件”
  - “选择 Markdown 文件”主按钮
  - “也可以把 .md 文件直接拖到这个窗口”说明
  - 支持扩展名和 10MB 限制说明
- 顶部操作按钮文案改为更短的“选择文件”，作为随时换文件的入口。
- Tauri 原生拖拽改为 Rust 侧 `on_webview_event` 直接接收 WebView DragDrop 事件：
  - `Enter`：向前端发 `markdown-drag-active`，显示覆盖层。
  - `Drop`：Rust 侧选择第一个 Markdown 文件并直接读取，然后向前端发 `markdown-file-opened`。
  - 非 Markdown 拖入：向前端发 `markdown-file-error`，显示错误提示。
  - `Leave`：关闭拖拽覆盖层。
- 保留浏览器/dev 环境 HTML5 拖拽 fallback，方便自动化验证。
- 新增首屏可用性测试 `src/App.test.tsx`。
- Rust 侧新增多文件拖入选择第一个 Markdown、无 Markdown 时返回空的测试。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
4 个前端测试文件通过
11 个前端测试通过
5 个 Rust 测试通过
```

Browser/dev 验证：

- 初始首屏可见“打开一个 Markdown 文件”和“选择 Markdown 文件”。
- 模拟拖拽进入时显示“松开以打开 Markdown”覆盖层。
- 模拟拖入 `browser-drop-fixed.md` 后标题切换为 `Browser Drop Fixed`，无 console error。
- 视觉检查确认首屏入口明显，同时仍保持低干扰 Typora-like 阅读器风格。

### 下一步建议

请重新打开最新构建的 App 再试：

```bash
open /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
```

如果这次真实 macOS 拖拽仍然异常，下一步优先接入运行时日志/调试面板，直接把 native drag event 是否到达、读取路径、错误原因显示出来。
