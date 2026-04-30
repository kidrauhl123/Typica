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

## 2026-04-28 14:55 CST — 修复 macOS 原生 App 首屏空白

### 用户反馈

用户打开打包后的 macOS App 后，窗口只有标题栏和浅色空白内容区，没有欢迎页、打开入口、拖拽提示或示例 Markdown。这个问题属于启动即不可用。

### 排查过程

- 先验证打包产物存在，但真实 native App 截图仍然空白。
- 给 `index.html` 加入启动 fallback 和全局 `error` / `unhandledrejection` 诊断，避免未来再出现完全无提示白屏。
- 修复 Tauri/Vite 基础加载配置：
  - Vite 使用 `base: './'`，确保 packaged App 使用相对资源路径。
  - Tauri `devUrl` 和 Vite dev server 对齐到 `http://127.0.0.1:5173`，减少 WKWebView/localhost 解析不确定性。
  - main window 显式加载 `index.html`。
- 通过 native 截图捕获到真实启动错误：

```text
SyntaxError: Invalid regular expression: invalid group specifier name
```

### 根因

macOS 12.7.6 的 WKWebView/JavaScriptCore 对部分现代正则语法不兼容。当前前端 bundle 中有两类来源会触发这类语法：

- Shiki JavaScript regex engine / TextMate grammar chunk。
- `remark-gfm` 内部的 autolink literal 逻辑，产物中包含 lookbehind 正则。

浏览器/Vite/Node 测试能通过，但真实 macOS WebView 启动时会抛 SyntaxError，导致 React UI 没有机会渲染，用户看到空白窗口。

### 已修复

- 暂时移除 Shiki 运行时高亮，代码块降级为稳定的 `<pre><code>` + 语言标签样式，优先保证 App 启动和阅读体验可用。
- 移除 `remark-gfm`，改为只组合 WebKit-safe 的 GFM 子能力：
  - strikethrough
  - table
  - task list item
- 暂不启用 GFM autolink literal，避免旧 WKWebView 不支持的 lookbehind 正则。
- 从依赖中移除 `remark-gfm` 和 `shiki`，新增明确依赖的 GFM 子包。
- 新增回归测试：
  - `CodeBlock.test.tsx`：防止启动路径重新引入 Shiki chunk。
  - `MarkdownRenderer.compat.test.ts`：防止重新引入 `remark-gfm` / GFM autolink literal。
  - `configSafety.test.ts` / `vite.config.test.ts`：保护 Tauri/Vite 启动配置。
- 清理诊断阶段的手动 WebView 创建方案，恢复由 Tauri window config 创建主窗口。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
8 个前端测试文件通过
18 个前端测试通过
5 个 Rust 测试通过
```

构建后扫描 `dist/assets/*.js`，确认不再包含这些已知风险 token：

```text
(?<
(?<=
(?<!
shiki
@shikijs
gfm-autolink
```

真实 macOS App 截图验证通过：

```text
/Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
/tmp/markdownpreview-fixed-native-2.png
```

视觉检查确认：

- 不再空白。
- 没有启动错误。
- 能看到 `Welcome.md`。
- 能看到“打开一个 Markdown 文件”。
- 能看到“选择 Markdown 文件”按钮。
- 能看到拖拽提示。
- 示例 Markdown 正文和右侧目录正常渲染。

### 后续

代码高亮会作为单独任务恢复，必须选择兼容 macOS WKWebView 的方案，不能再让高亮库影响 App 启动。下一步仍建议继续做 Finder 双击 `.md` 打开 / Open With 支持。

## 2026-04-28 15:11 CST — 修复真实拖拽打开和目录/正文布局冲突

### 用户反馈

用户重新测试后确认 App 已经可以正常预览，但仍有两个不可接受的问题：

- Markdown 文件仍不能直接拖入窗口打开，只能点击选择文件。
- 右侧目录和正文视觉上混在一起，破坏阅读布局。

### 根因

- Tauri 2 WebView 默认会拦截系统文件拖拽事件；之前 Rust 侧监听 WebView drag/drop 的方案没有稳定转化为用户可用的前端打开行为。真实用户拖入 `.md` 时，HTML5 drop fallback 也因为 Tauri runtime 判断被跳过，导致没有反应。
- 阅读布局使用 fixed 目录叠在窗口右侧，正文仍按居中宽度独立排版。在较窄窗口或正文/目录宽度接近时，目录会侵入正文阅读区域，看起来像两者混在一起。

### 已修复

- 在 Tauri main window 配置中显式设置：

```json
"dragDropEnabled": false
```

让 WebView 不再拦截系统文件拖拽，文件拖入窗口后由前端 HTML5 drop handler 接收并读取。

- 移除前端拖拽 handler 中 “Tauri 环境直接跳过 HTML5 拖拽” 的限制，让 release App 和浏览器/dev 都走同一套可靠的 drop fallback。
- 拖拽进入时设置 `dropEffect = 'copy'`，并继续显示“松开以打开 Markdown”覆盖层。
- 把阅读区改成明确的 CSS Grid 双栏：正文列 + 目录列。
- 目录从 `position: fixed` 改为 grid 内的 `position: sticky`，不再漂浮压到正文上。
- 正文 `.markdown-body` 去掉自身大块居中 padding，由外层 reader grid 统一控制宽度、间距和左右分栏。
- 小屏幕下隐藏目录，避免窄窗口里目录强行挤占正文。

### 新增回归测试

- `configSafety.test.ts`：检查 Tauri main window 明确禁用 native drag/drop 拦截，确保 HTML5 drop fallback 能接收文件。
- `src/features/file/dropHandling.test.ts`：检查 App 中不再因为 Tauri runtime 而跳过 browser/HTML5 drop handler。
- `src/features/layout/readerLayout.test.ts`：检查目录使用 grid/sticky 布局，不再使用 fixed 浮层覆盖正文。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

Browser/dev 自动化验证：

- 模拟拖入 `drag-works.md` 后，文件名切换为 `drag-works.md`，正文标题切换为 `Drag Works`。
- 模拟 dragover 后能显示“松开以打开 Markdown”覆盖层。
- DOM 几何检查显示目录和正文没有重叠。

真实 macOS App 截图验证：

```text
/tmp/markdownpreview-layout-drag-fix.png
```

视觉检查确认：

- App 正常显示。
- 右侧目录作为独立卡片位于正文右侧。
- 正文与目录之间有明确留白，没有重叠。
- “选择 Markdown 文件”和拖拽提示入口可见。

### 备注

自动化环境无法像用户手动 Finder 那样完整模拟系统级文件拖入 release App；本次修复的关键是关闭 Tauri WebView 对文件拖拽的 native 拦截，并让 App 内 HTML5 drop handler 在 Tauri release 环境也执行。下一轮用户手动验证如果仍异常，应在界面内加入拖拽诊断状态，直接显示 dragover/drop 是否到达、文件名和错误原因。

## 2026-04-28 15:23 CST — 功能可用后的 UI chrome 打磨计划

### 用户反馈

用户确认当前核心功能已经可用：Markdown 可以正常预览，拖拽打开也可用。

新的产品反馈集中在细节质感上：

- 上方功能栏仍然偏重，可以更简洁。
- “目录”和“深色”等低频/状态型功能可以用图标展示，而不是占用过多文字空间。
- 当前阶段应继续提升 Typora-like 阅读器的克制感和完成度，而不是只堆功能。

### 设计判断

MarkdownPreview 的定位是高颜值、低干扰的阅读器。功能可用后，下一步优先级应从“能不能打开”切换到“打开后是否像一个真正的阅读产品”。

因此下一轮开发优先做 **UI chrome 精简与阅读体验打磨**，再继续做 Finder/Open With 这类桌面集成功能。

### 下一步计划：UI chrome polish

#### P0：顶部栏简化

- 将顶部工具栏从“文字按钮堆叠”改为更轻的阅读器 chrome。
- 保留当前文件名/状态，但降低视觉重量。
- 将“目录”“深色/浅色”改为图标按钮：
  - 目录：列表/侧栏图标。
  - 主题：月亮/太阳图标。
- “选择文件”作为主要操作保留，但样式更克制，不抢正文注意力。
- 为图标按钮补齐 `aria-label` 和 tooltip/title，避免可访问性倒退。

#### P1：目录视觉继续打磨

- 目录卡片进一步降低存在感，让它像阅读辅助，而不是正文的一部分。
- 当前标题高亮更细腻，减少大块背景。
- 目录宽度、字号、行距、缩进再调一轮。
- 小窗口下保持隐藏目录，必要时通过顶部图标临时打开。

#### P1：阅读区节奏微调

- 复查正文最大宽度、左右留白、标题间距和欢迎卡片位置。
- 让欢迎卡片在打开真实文档后可考虑收起或降噪，避免长期占据阅读入口。
- 确保浅色/深色主题下顶部栏、目录、正文的层级都清楚。

### 验证标准

下一轮 UI 打磨完成后必须验证：

```text
npm run check
npm run test
npm run build
cargo +stable check --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

并且必须做真实 App 截图检查：

- 顶部栏是否更轻。
- 目录是否不抢正文。
- 图标按钮是否一眼能理解。
- 浅色和深色主题都无明显错位。
- 打开、拖拽、隐藏目录、切换主题仍可用。

### 后续功能顺序

完成 UI chrome polish 后，再进入下一项桌面集成功能：

1. Finder 双击 `.md` 打开 / Open With 支持。
2. 最近文件列表。
3. 文件变化自动刷新。
4. 代码高亮兼容方案恢复。

## 2026-04-28 15:40 CST — 完成 UI chrome 精简和目录视觉降噪

### 已完成

- 顶部栏高度从 52px 收到 46px，透明度和边框进一步降低，整体更像低干扰阅读器 chrome。
- 左侧文档信息缩小视觉重量：Markdown 标识、文件名、副标题都更轻。
- 右侧操作区改成紧凑控件：
  - 目录：图标按钮，保留 `aria-label` / `title` / `aria-pressed`。
  - 主题切换：月亮/太阳图标按钮，按当前主题显示“切换到深色主题/切换到浅色主题”。
  - 选择文件：保留文字，但改为文件夹图标 + 轻量按钮，不再使用强主按钮样式。
- 右侧目录进一步降噪：
  - 去掉卡片背景、圆角和阴影。
  - 改成左侧细分隔线 + sticky 窄栏。
  - 当前目录项用细竖线高亮，不再使用大块背景。
  - 字号、行距和透明度降低，让目录成为阅读辅助而不是第二正文。
- 小屏幕下继续隐藏目录，避免挤压正文。

### 新增/调整测试

- `src/App.test.tsx` 新增顶部 chrome 可访问性测试，确保图标化后仍可通过按钮名称访问：
  - `隐藏目录`
  - `切换到深色主题`
  - `选择文件`
- 修正测试清理逻辑，避免多次 render 时重复 DOM 干扰查询。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable check --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

测试结果：

```text
10 个前端测试文件通过
22 个前端测试通过
```

视觉验证：

- 真实 macOS App 浅色截图：

```text
/tmp/markdownpreview-ui-polish-light-native.png
```

- Browser/dev 浅色视觉检查确认：顶部栏简洁，右上角有目录图标、主题图标和选择文件按钮，右侧目录低干扰。
- Browser/dev 深色视觉检查确认：顶部栏、图标按钮、右侧目录、正文层级都正常，无错位或遮挡。
- Browser/dev 拖拽回归确认：模拟拖入 `ui-polish-drop.md` 后文件名和正文标题正常切换。

### 下一步

UI chrome 打磨完成后，下一步进入桌面集成：**Finder 双击 `.md` 打开 / Open With 支持**。

## 2026-04-28 16:08 CST — 支持 Finder/Open With 打开并给代码块加复制按钮

### 本轮目标

按计划继续桌面集成，同时补一个阅读器高频细节：

1. 让 MarkdownPreview 可以从 macOS Finder / Open With 打开 Markdown 文件。
2. 给代码块右上角增加复制按钮，方便阅读技术文档时复制片段。

### 已完成

#### Finder / Open With 支持

- 在 Tauri bundle 配置中新增 Markdown 文件关联：
  - `.md`
  - `.markdown`
  - `.mdown`
  - `.mkd`
- macOS bundle 角色设为 `Viewer`，handler rank 设为 `Alternate`，避免抢占系统默认编辑器，同时可在“打开方式”里选择 MarkdownPreview。
- Rust 侧接入 `RunEvent::Opened`，处理 macOS 通过 Finder/Open With 传入的 file URL。
- 继续复用现有安全读取规则：
  - 只接受 Markdown 扩展名；
  - 必须是普通文件；
  - 文件大小不超过 10MB；
  - Rust 侧 canonicalize 后读取。
- 增加 `PendingOpenedDocument` 状态和 `take_pending_opened_markdown_file` command：
  - 防止 App 冷启动时 Open With 事件早于前端 listener，导致文件打开事件丢失；
  - 前端启动订阅 native events 后会主动取一次 pending document。

#### 代码块复制按钮

- `CodeBlock` 顶部 caption 从单纯语言标签改为：左侧语言、右侧“复制”按钮。
- 点击后调用 `navigator.clipboard.writeText(code)`，复制原始 fenced code 内容。
- 成功后按钮短暂显示“已复制”；失败时显示“复制失败”。
- 样式保持低干扰：默认半透明，hover/focus 时提高可见度。
- 保持此前 macOS WKWebView 兼容约束：没有恢复 Shiki，没有引入高风险正则或高亮 chunk。

### 新增/调整测试

- `configSafety.test.ts`：断言 bundle 注册 Markdown 文件关联。
- `finderOpen.test.ts`：静态断言 Rust 侧存在 `RunEvent::Opened`、`handle_opened_urls`、`PendingOpenedDocument` 和 pending command。
- `src-tauri/src/main.rs` Rust 单测新增：
  - 从 file URL 列表里选择 Markdown 文件；
  - 忽略非 file URL。
- `CodeBlock.test.tsx`：验证复制按钮会把原始代码写入 clipboard，并显示“已复制”。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
11 个前端测试文件通过
26 个前端测试通过
7 个 Rust 测试通过
```

兼容性扫描：

```text
bad_tokens= []
```

确认打包 JS 中仍未出现旧 WKWebView 风险 token：

```text
(?<
(?<=
(?<!
shiki
@shikijs
gfm-autolink
```

真实 App 验证：

- `Info.plist` 已包含 `CFBundleDocumentTypes`，列出 `md/markdown/mdown/mkd`。
- 使用命令模拟 Open With：

```bash
open -n -a /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app /tmp/markdownpreview-open-with-test.md
```

- 真实 macOS App 截图确认：
  - 顶部显示 `markdownpreview-open-with-test.md`；
  - 正文显示 `Open With Works`，不是 Welcome 示例；
  - 代码块右上角显示“复制”按钮；
  - 右侧目录和正文布局正常。

截图路径：

```text
/tmp/markdownpreview-open-with-copy-native.png
```

浏览器/dev 回归：

- 模拟点击代码块复制按钮，确认按钮变为“已复制”；
- clipboard 收到完整原始代码内容。

### 下一步建议

桌面集成进入可用状态后，下一步建议做 **最近文件列表**：

- 打开/拖拽/Open With 成功后记录最近文件；
- 欢迎页显示最近打开的 Markdown；
- 点击最近文件直接打开；
- 仍由 Rust 侧校验和读取，避免前端任意读路径。

## 2026-04-28 16:51 CST — 欢迎页支持最近文件列表

### 目标

让 MarkdownPreview 从“能打开文件”进一步变成更顺手的日常阅读器：用户重新打开 App 后，可以直接从欢迎页继续打开最近看过的 Markdown。

### 已完成

- 新增最近文件持久化模块 `src/features/file/recentMarkdownFiles.ts`：
  - 使用 localStorage 保存最近打开的 Markdown；
  - 只记录有真实本地路径的文档，不记录示例文档或浏览器/HTML5 pathless 文档；
  - 按最近打开时间倒序；
  - 相同路径自动去重；
  - 最多保留 8 条；
  - 支持移除单条最近记录。
- 欢迎页新增“最近打开”区域：
  - 显示文件名和上级目录；
  - 点击条目可重新打开；
  - 右侧 `×` 可从最近列表移除；
  - 视觉保持低干扰，不覆盖正文或右侧目录。
- 新增 Rust command `open_recent_markdown_file(path)`：
  - 前端只传最近列表里的 path；
  - Rust 侧继续复用 `read_selected_markdown_file`；
  - 重新校验扩展名、普通文件、10MB 限制和 canonicalize，避免前端直接任意读文件。
- 点击失效最近文件时：
  - 显示友好错误；
  - 自动从最近列表移除该条记录。

### 新增/调整测试

- `src/features/file/recentMarkdownFiles.test.ts`：验证新增、去重、忽略不可重开文档、最多 8 条、移除/清空。
- `src/App.test.tsx`：验证欢迎页展示最近文件，并验证点击最近文件会走 native safe-read command。
- `recentFileOpen.test.ts`：静态保护 Rust 侧 `open_recent_markdown_file` command 和安全读取链路。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
13 个前端测试文件通过
34 个前端测试通过
7 个 Rust 测试通过
```

兼容性扫描：

```text
bad_tokens= []
```

确认打包 JS 中仍未出现旧 WKWebView 风险 token：

```text
(?<
(?<=
(?<!
shiki
@shikijs
gfm-autolink
```

### 真实 App 验证

- 使用 Open With 打开测试文件：

```bash
open -n -a /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app /tmp/markdownpreview-recent-files-test.md
```

- 关闭后重新打开 MarkdownPreview，真实 macOS App 截图确认：
  - 欢迎页正常显示；
  - “最近打开”区域显示 `markdownpreview-recent-files-test.md`；
  - 路径显示 `/private/tmp`；
  - 最近文件列表、正文和右侧目录没有重叠。

截图路径：

```text
/tmp/markdownpreview-recent-list-native.png
```

### 下一步建议

继续做 **文件变化自动刷新**：当当前打开的 Markdown 被外部编辑器修改时，MarkdownPreview 自动刷新内容，或至少给出“文件已更新，点击刷新”的轻提示。

## 2026-04-28 17:21 CST — 当前文件自动刷新，并修复目录跳转被顶部栏遮挡

### 目标

提升日常阅读体验：

- 当前 Markdown 在外部编辑器中保存后，MarkdownPreview 自动刷新内容；
- 点击右侧目录跳转标题时，目标标题不要被固定顶部功能栏遮挡。

### 已完成

- 新增文件自动刷新链路：
  - Rust 返回 Markdown 文档时增加 `modifiedAtMs`；
  - 前端只对有真实本地路径的 native 文档启用轮询；
  - 默认每 2 秒检查一次当前文件是否更新；
  - 文件发生变化时自动重新读取并刷新正文；
  - 自动刷新不再滚回文档顶部，避免打断阅读位置；
  - 刷新成功后显示轻提示“文件已自动刷新”。
- 新增 Rust command `refresh_markdown_file(path, known_modified_at_ms)`：
  - 先 canonicalize；
  - 复用 Markdown 扩展名、普通文件、10MB 限制等安全校验；
  - 未变化时返回 `None`，变化后返回最新 `MarkdownDocument`。
- 修复目录跳转遮挡：
  - 在 `html` 上设置 `scroll-padding-top: var(--anchor-offset)`；
  - 在 Markdown 标题上设置 `scroll-margin-top: var(--anchor-offset)`；
  - 选择这种方式而不是滚动隐藏顶部栏：跳转位置更稳定，顶部栏仍保留可见入口，不会因隐藏/浮现造成阅读时的额外抖动。

### 新增/调整测试

- `src/App.test.tsx`：验证 native 文档会调用 `refresh_markdown_file` 并自动更新正文，显示“文件已自动刷新”。
- `src/features/layout/anchorOffset.test.ts`：静态保护 `scroll-padding-top` / `scroll-margin-top`，防止目录跳转重新被顶部栏遮挡。
- `fileAutoRefresh.test.ts`：静态保护 Rust 侧 `refresh_markdown_file` command 和安全读取链路。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
15 个前端测试文件通过
37 个前端测试通过
7 个 Rust 测试通过
```

兼容性扫描：

```text
bad_tokens= []
```

确认打包 JS 中仍未出现旧 WKWebView 风险 token：

```text
(?<
(?<=
(?<!
shiki
@shikijs
gfm-autolink
```

### 浏览器/真实 App 验证

- 浏览器点击右侧目录“表格也不能廉价”后检查：
  - 目标标题没有被顶部功能栏遮挡；
  - `headingTop - topBarBottom` 为正；
  - `scroll-padding-top` 和 `scroll-margin-top` 均为 `86px`。
- 真实 macOS App 验证：
  - 使用 Open With 打开 `/tmp/markdownpreview-auto-refresh-test.md`；
  - 外部改写文件内容；
  - 等待自动刷新后截图确认正文显示 `Auto Refresh After` 和 `The external editor changed this file.`；
  - 顶部功能栏没有遮挡标题。

截图路径：

```text
/tmp/markdownpreview-auto-refresh-after.png
```

### 下一步建议

继续做 **当前文档搜索**：支持 Cmd+F / 搜索框，在当前 Markdown 中查找标题和正文，高亮匹配项并跳转上一个/下一个。

## 2026-04-28 17:56 CST — 目录跳转改为顶部栏滚动隐藏方案

### 背景

前一版用 `scroll-padding-top` / `scroll-margin-top` 给目录跳转留出顶部栏间距。实际体验里，标题跳转后没有贴到视口顶部，不符合“跳转到该标题位置”的直觉。

本轮调整为用户更倾向的 **隐藏顶部栏方案**：标题可以自然贴近视口顶部，顶部功能栏在需要时再出现。

### 已完成

- 顶部功能栏支持按滚动方向自动隐藏/显示：
  - 向下滚动时隐藏到窗口上方；
  - 向上滚动或回到顶部时重新显示；
  - 键盘 focus 到顶部栏时保持可见。
- 点击右侧目录条目时，先隐藏顶部功能栏，再执行标题跳转。
- 目录跳转不再依赖大号锚点偏移：
  - 移除 `html { scroll-padding-top: var(--anchor-offset) }`；
  - 移除 Markdown 标题上的 `scroll-margin-top: var(--anchor-offset)`。
- `Toc` 组件新增 `onNavigate` 回调，目录点击时由 App 控制顶部栏隐藏。
- 保留 macOS 系统标题栏/红黄绿窗口按钮不动；Obsidian 式 titlebar overlay 暂不做，避免一次性引入原生窗口 chrome 改造风险。

### 新增/调整测试

- `src/App.test.tsx`：新增顶部栏下滑隐藏、上滑显示测试。
- `src/App.test.tsx`：新增点击目录前隐藏顶部栏测试。
- `src/features/layout/anchorOffset.test.ts`：改为保护“顶部栏可隐藏 + 不再用锚点偏移”的新交互。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

测试结果：

```text
15 个前端测试文件通过
39 个前端测试通过
7 个 Rust 测试通过
```

兼容性扫描：

```text
bad_tokens= []
```

### 浏览器/真实 App 验证

- 浏览器验证：
  - 向下滚动后 `.top-bar` 变为 `top-bar is-hidden`；
  - 向上滚动后 `.top-bar` 恢复可见；
  - 点击目录“表格也不能廉价”后，顶部栏隐藏，标题位于视口顶部附近；
  - 检查值：`topBarBottom: -8`、`headingTop: -0.140625`。
- 真实 macOS App 验证：
  - App 正常启动，不空白；
  - 向下滚动后，应用内部顶部工具栏隐藏到上方；
  - 正文没有被顶部工具栏遮挡；
  - 右侧目录布局正常。

截图路径：

```text
/tmp/markdownpreview-hidden-topbar-native.png
/tmp/markdownpreview-topbar-hidden-after-scroll-native.png
```

### 下一步建议

继续做 **当前文档搜索**：支持 Cmd+F / 搜索框，在当前 Markdown 中查找标题和正文，高亮匹配项并跳转上一个/下一个。搜索跳转也应复用“先隐藏顶部栏，再跳转到目标”的规则。

## 2026-04-28 19:27 CST — 源码编辑、Cmd+S 安全保存与当前文档搜索

### 背景

产品方向从纯 Markdown 阅读器进入 **Typora-like 轻编辑器** 阶段：仍保持打开后像排版文章一样好读，但补上日常使用最基本的编辑和搜索能力。

本轮目标：

- 支持当前文档搜索：`Cmd/Ctrl+F` 打开搜索框，高亮匹配项，支持上一个/下一个和 `Esc` 关闭。
- 支持阅读/编辑切换：第一版先做源码编辑模式，不直接上复杂 WYSIWYG。
- 支持真实本地 Markdown 文件 `Cmd/Ctrl+S` 保存。
- 保存继续走 Rust 安全边界，不让前端任意写文件。

### 已完成

#### 当前文档搜索

- 新增 `src/features/search/domSearch.ts`，用 DOM `TreeWalker` 搜索渲染后的正文文本。
- 匹配项用 `<mark class="search-match">` 高亮，当前匹配项用 `.is-current` 强调。
- `Cmd/Ctrl+F` 打开搜索框；`Enter` 跳到下一个，`Shift+Enter` 跳到上一个，`Esc` 关闭并清理高亮。
- 搜索跳转复用顶部栏隐藏策略，避免匹配位置被顶部栏遮挡。
- 搜索计数和 DOM 高亮分离：先 `countSearchMatches` 统计，再在 layout effect 后高亮，避免 React 重渲染导致表格等区域计数和高亮不一致。
- 进入源码编辑模式时自动关闭阅读态搜索，避免在 textarea/source editor 里做 DOM 高亮。

#### 源码编辑模式

- 顶部新增轻量“编辑/阅读”模式切换。
- 编辑模式显示原生 textarea 源码编辑器，保留低干扰阅读器 chrome。
- 新增 `draftContent` 和 dirty 状态，顶部显示未保存状态。
- 自动刷新在编辑模式或 dirty 状态暂停，避免外部文件轮询覆盖未保存内容。
- 切回阅读模式后预览使用最新文档内容。

#### Cmd+S 安全保存

- 前端新增 `saveMarkdownFile(path, content)` wrapper；非 Tauri 环境给出“保存只能在桌面 App 中使用”的错误。
- Rust 新增 `save_markdown_file(path, content)` command。
- 保存前复用现有安全校验：
  - canonicalize 路径；
  - 必须是普通文件；
  - 只允许 `.md/.markdown/.mdown/.mkd`；
  - 内容大小不超过 10MB；
  - 写入后重新读取文件并返回更新后的 `MarkdownDocument` / `modifiedAtMs`。
- 示例文档或无真实 path 的文档不允许保存，会提示先打开真实 Markdown 文件。

### 新增/调整测试

- `src/App.test.tsx`：覆盖搜索快捷键、搜索计数/高亮/跳转、编辑模式、dirty 状态、保存按钮和 `Cmd+S` 行为。
- `fileSave.test.ts`：静态保护前端保存 wrapper、Rust `save_markdown_file` command、invoke handler 注册和保存安全校验链路。
- `src-tauri/src/main.rs`：新增 Rust 保存测试，确认写入 Markdown 文件后会返回更新内容和修改时间。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable fmt --manifest-path src-tauri/Cargo.toml
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

兼容性扫描通过：

```text
bad_tokens= []
```

确认打包 JS 中仍未出现旧 WKWebView 风险 token：

```text
(?<
(?<=
(?<!
shiki
@shikijs
gfm-autolink
```

### 浏览器/真实 App 验证

Browser/dev 验证：

- `Cmd+F` 能打开搜索框。
- 搜索“表格”显示 `1 / 4`，DOM 中 4 个匹配项均有高亮。
- `Enter` 跳到下一个匹配项，并隐藏顶部栏。
- `Esc` 关闭搜索并清理所有 `<mark>`。
- 点击编辑按钮进入源码编辑器。

真实 macOS App 验证：

- 使用 Open With 打开 `/tmp/markdownpreview-native-edit-test.md`。
- `Cmd+F` 打开搜索框，粘贴 `NativeNeedle` 后显示 `1 / 2`，正文/表格匹配项可见并高亮。
- 点击“编辑”进入源码编辑模式，真实 App 中显示 Markdown textarea。
- 在编辑器中把正文改为 `Saved by CmdS verification.`，按 `Cmd+S` 保存。
- 读取磁盘文件确认内容已写回。
- 切回阅读模式后，预览中显示 `Saved by CmdS verification.`，不是源码 textarea。

截图路径：

```text
/tmp/markdownpreview-native-search-paste.png
/tmp/markdownpreview-native-edit-mode.png
/tmp/markdownpreview-native-after-cmds-save.png
/tmp/markdownpreview-native-preview-after-save.png
```

### 下一步建议

下一阶段继续沿着 Typora-like 轻编辑器路线推进，但方向调整为 **Obsidian-like Live Preview 编辑体验**：默认编辑模式不应只是左右分屏源码，而应在保持阅读排版质感的同时，只让当前正在编辑的块/局部显示 Markdown 源码；纯源码编辑保留为显式“源码模式”。

## 2026-04-28 19:32 CST — 编辑方向调整为 Obsidian-like Live Preview

### 用户反馈

分屏编辑虽然有价值，但用户更喜欢类似 Obsidian 的写作体验：

- 默认编辑模式不应纯显示 Markdown 源码；
- 只有正在编辑的那一部分显示源码，方便修改；
- 其余部分仍应像阅读模式一样正常渲染、排版好看；
- 表格、标题、列表、引用等内容在非编辑焦点区域仍应保持良好阅读体验；
- 纯源码编辑可以存在，但应作为显式选择的“源码模式”，不是默认编辑体验。

### 产品方向更新

MarkdownPreview 的编辑路线从“源码编辑 + 可选分屏预览”调整为：

```text
Typora-like Reader
→ 源码编辑安全保存基础能力
→ Obsidian-like Live Preview 编辑体验
→ 再评估更接近 Typora 的 WYSIWYG
```

核心原则：**编辑模式也要保留阅读质感**。用户写作时不应被整篇源码包围，而应像在阅读排版好的文章，只在当前编辑位置暴露必要 Markdown 语法。

### 建议实现路线

#### Phase 1：块级 Live Preview 原型

- 将 Markdown 文档解析为块级结构：标题、段落、列表、引用、代码块、表格等。
- 默认渲染所有块为阅读态 HTML。
- 点击某个块后，只把该块切换为可编辑 textarea/source editor。
- blur 或确认后，将该块写回全文 Markdown，并重新渲染。
- 保留当前全文件 `Cmd+S` 保存链路和 dirty 状态。

#### Phase 2：常见块类型体验打磨

- 标题：点击标题后显示 `# / ##` 源码，离开后恢复漂亮标题。
- 段落：点击段落后显示该段源码，支持加粗、链接等原始 Markdown。
- 列表：先以整个列表块为单位编辑，避免逐行编辑造成结构错乱。
- 引用：以整个引用块为单位编辑。
- 代码块：继续保持源码编辑体验，但外观像代码块。
- 表格：优先保持阅读态渲染；点击表格后先进入源码表格编辑，后续再做表格可视化编辑。

#### Phase 3：增强编辑器内核

在块级 Live Preview 原型稳定后，再评估是否需要引入专门编辑器内核：

- CodeMirror：适合增强源码块编辑、选区、快捷键、搜索替换；风险较低。
- ProseMirror / Milkdown：更接近块级富文本和 WYSIWYG；能力强但复杂度高。
- 自研完整 WYSIWYG：暂不优先，除非前两者无法满足产品体验。

### 保留能力

- 当前源码编辑模式保留，作为“源码模式”。
- `Cmd+S` 安全保存继续复用 Rust command。
- 当前文档搜索继续保留在阅读/Live Preview 渲染 DOM 上。
- 自动刷新仍需在 dirty 或编辑中暂停，避免覆盖用户输入。

### 下一步建议

下一轮开发不急着做传统分屏，而是先做 **块级 Live Preview 原型**：点击段落/标题/表格等块时局部进入源码编辑，其余内容保持渲染阅读态。先覆盖标题、段落、列表、引用、代码块、表格这几个核心块型，验证整体体验后再决定是否引入 CodeMirror 或 ProseMirror/Milkdown。

## 2026-04-28 19:56 CST — 块级 Live Preview 编辑原型

### 已完成

- 新增块级 Markdown 解析器 `src/features/live-preview/markdownBlocks.ts`：
  - 支持 heading、paragraph、list、blockquote、fenced code、table 等核心块型；
  - 保留每个块的 `raw`、分隔空白、行号和 offset，便于局部替换；
  - 提供 `replaceMarkdownBlock`，把单个块的编辑结果写回整篇 Markdown。
- 新增 `LivePreviewEditor`：
  - 编辑模式默认不再是整篇源码 textarea；
  - 所有块默认按阅读态渲染；
  - 点击某个块时，仅该块切换为 Markdown 源码 textarea；
  - 其余标题、表格、列表、代码块、引用等继续保持渲染状态。
- 顶部模式调整为：
  - “编辑”：进入 Obsidian-like Live Preview；
  - “源码”：进入整篇源码模式；
  - “阅读”：退出编辑并回到纯阅读预览。
- 保留并复用现有 `draftContent`、dirty 状态、`Cmd+S` 安全保存、自动刷新暂停策略和搜索入口。
- 样式新增 `.live-preview-editor`、`.live-preview-block`、`.block-editor` 等，保证局部编辑不破坏整体阅读版式。

### 测试

- 新增 `src/features/live-preview/markdownBlocks.test.ts`：覆盖标题、段落、表格、列表、引用、代码块的块解析，以及局部替换不影响其他块。
- 调整 `src/App.test.tsx`：覆盖默认编辑模式为 Live Preview、点击段落后只出现单块 textarea、表格仍保持渲染、修改块后 `Cmd+S` 保存整篇 Markdown。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo +stable fmt --manifest-path src-tauri/Cargo.toml
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

兼容性扫描通过：

```text
bad_tokens= []
```

### 浏览器/真实 App 验证

Browser/dev 验证：

- 点击“编辑”后进入 Live Preview，页面没有整篇源码 textarea。
- 点击段落后，只有该段落显示 Markdown 源码；其他标题、列表、代码块、表格继续渲染。
- 修改段落后顶部显示“未保存”，保存按钮启用。
- 点击“源码”可切换到整篇 Markdown 源码模式，说明源码模式仍作为显式 fallback 保留。

真实 macOS App 验证：

- 使用 Open With 打开 `/tmp/markdownpreview-live-native-test.md`。
- 初始阅读态正确显示标题、段落、表格和列表。
- 进入 Live Preview 后，局部块可变为源码编辑框，其他块继续渲染。
- 在真实 App 中修改表格块为 `Edited via native Live Preview / Saved`，按 `Cmd+S` 保存。
- 读取磁盘文件确认内容已写回。
- 切回阅读模式后，表格以渲染表格显示保存后的 `Edited via native Live Preview` 和 `Saved`。

截图路径：

```text
/tmp/markdownpreview-live-native-open.png
/tmp/markdownpreview-live-native-edit-mode.png
/tmp/markdownpreview-live-native-paragraph-edit.png
/tmp/markdownpreview-live-native-after-save.png
/tmp/markdownpreview-live-native-read-after-save.png
```

### 下一步建议

继续打磨 Live Preview 的编辑体验细节：优先做 blur/Enter/Esc 的块提交与取消、中文输入法/选区稳定性、列表/引用/代码块的高度自适应、dirty 时切换文件/关闭窗口提示；之后再考虑引入 CodeMirror 来增强当前块的源码编辑体验。
## 2026-04-28 20:19 CST — Live Preview 向 Obsidian 编辑态靠拢

### 用户反馈

用户指出第一版块级 Live Preview 虽然实现了“只把正在编辑的部分变成源码”，但仍然不像 Obsidian：

- 标题编辑时不应变成小号源码 textarea；应像 Obsidian Live Preview 一样，显示 `#` 标记，同时标题文本仍保持大标题视觉。
- 正文段落编辑时也应保持接近预览模式的正文排版，而不是变成小号等宽源码框。
- 顶部工具栏应更简洁：主入口只有阅读/编辑图标，整篇源码模式不应直接暴露在工具栏，而应藏到设置里。
- 表格的最终目标不是源码表格 textarea，而是渲染成表格后直接在单元格内编辑，并提供简单加行列、删行列、拖动顺序等操作。

### 本轮调整

- 顶部主模式按钮改为更接近 Obsidian 的图标式阅读/编辑切换。
- 移除工具栏上的直接“源码”入口；在编辑状态下新增“编辑设置”弹层，可在“实时预览 / 源码模式”之间切换。
- 标题块编辑态改为 Obsidian-like：
  - 单独显示 Markdown 标题标记 `# / ## / ...`；
  - 标题文本使用接近预览模式的标题字号、字重、字体，而不是普通源码 textarea。
- 段落块编辑态改为 prose 风格 textarea，继承阅读正文的字体、字号和行高，减少“掉回源码编辑器”的割裂感。
- `Esc` 可退出当前块编辑，便于从标题编辑切换到其他块。

### 测试与验证

- 更新 `src/App.test.tsx`：
  - 覆盖整篇源码模式不再出现在主工具栏；
  - 覆盖源码模式可从“编辑设置”中进入；
  - 覆盖标题编辑态显示 `#` 标记，并使用标题编辑样式；
  - 覆盖段落编辑态使用 prose 风格编辑器。
- 已通过：

```text
npm run check
npm run test
npm run build
```

- 兼容性扫描通过：

```text
bad_tokens= []
```

- Browser/dev 视觉验证：
  - 点击编辑后进入 Live Preview；
  - 点击一级标题后，当前标题显示 `#`，标题文本仍为大标题视觉；
  - 顶部工具栏没有直接“源码”按钮，只保留阅读/编辑、编辑设置、保存、搜索、目录、主题、选择文件等低干扰入口。

### 下一步建议

继续把 Live Preview 从“块级源码 textarea”推向真正的 Obsidian-like 编辑体验：

1. 表格：优先做渲染表格内的单元格编辑、增删行列，再考虑拖动行列顺序。
2. 段落/标题：继续优化光标位置、选区、中文输入法和高度自适应。
3. 设置：后续加入默认打开模式设置，如默认阅读 / 默认编辑，以及编辑模式默认实时预览 / 源码。
4. 列表/引用/代码块：分别做更贴近其预览样式的编辑态，而不是全部退回普通 textarea。

## 2026-04-28 20:57 CST — 修复 Live Preview 换行与工具栏切换图标

### 背景
用户反馈 Live Preview 编辑态最大问题是按 Enter 没有反应，无法换行；同时顶部不应再把源码模式或编辑设置放在工具栏里，阅读/编辑应是一个固定位置的单一图标切换，点击后也不应出现额外圆圈 active 装饰。

### 本轮完成
- 修复 Live Preview active block 编辑器的 Enter 行为：
  - 标题编辑态从单行 input 改为保持标题视觉的 textarea；
  - 段落和标题编辑态显式处理 Enter，在当前光标位置插入换行；
  - 编辑器自动调整高度，避免新行被隐藏；
  - 进入编辑块时默认把光标放到文本末尾，减少点进来后 Enter 插到开头的误操作。
- 简化顶部工具栏：
  - 保留一个固定位置的阅读/编辑切换图标；
  - 移除主工具栏的编辑设置入口；
  - 不再展示源码模式入口；
  - 去掉 toolbar 内 `is-active` 圆圈类装饰逻辑，避免点击后出现额外高亮圈。
- 源码模式能力暂时不作为工具栏入口暴露，后续若需要，应进入真正的后台/偏好设置，而不是当前主工具栏。

### 验证
- 单测新增/更新覆盖：
  - 工具栏只有一个稳定的阅读/编辑切换入口；
  - 无源码按钮、无编辑设置按钮、无 active 圆圈类；
  - 标题和段落编辑态按 Enter 后会产生可见新行。
- 前端完整验证通过：`npm run check && npm run test && npm run build`。
- 兼容扫描通过：bundle 内无 `(?<`、`(?<=`、`(?<!`、`shiki`、`@shikijs`、`gfm-autolink`。
- Rust/Tauri 验证与打包通过：`cargo fmt/test/check/clippy -D warnings && npm run tauri:build`。
- 浏览器验证确认：标题编辑态 Enter 后 value 以换行结尾，textarea 高度自动增高；toolbar 内无源码/编辑设置按钮和 active 类。
- 真实 macOS App 验证确认：打开 `/tmp/markdownpreview-enter-toolbar-test.md`，进入编辑模式后按 Enter 可产生可见空行/光标保留，顶部无源码/编辑设置按钮/active 圆圈。

### 下一步建议
- 继续做表格渲染态单元格编辑；
- 再补 `Esc`、点击外部提交、撤销/重做、中文输入法组合输入等编辑手感验证。

## 2026-04-28 21:08 CST — 重新评估 Live Preview 编辑架构

### 背景
用户反馈当前 Live Preview 体验仍然很差：标题在预览和编辑态的格式不完全一致，Enter/连续换行不顺畅，光标在标题时按 ↓ 无法自然进入正文。用户要求整体参考 Obsidian 的做法。

### 调研结论
- Obsidian 主应用不是开源软件，`obsidianmd/obsidian-releases` 明确说明不包含 Obsidian 源码；不应依赖反编译或私有实现。
- Obsidian 公开插件文档和 API 说明显示其 Markdown 编辑器基于 CodeMirror 6，Live Preview 通过 CM6 editor extensions / decorations / state fields 等机制实现。
- 当前项目的块级 textarea 交换方案不是连续编辑器：每个块有独立 DOM/focus/selection，方向键、连续换行、光标跨块移动都需要自行重写，很难达到 Obsidian 的手感。

### 架构判断
停止继续把 `LivePreviewEditor` 的 block textarea 原型当作主编辑内核打补丁。下一阶段应迁移到 CodeMirror 6：
- 阅读模式继续使用现有 `MarkdownRenderer`；
- 编辑模式改成单一 CodeMirror Markdown 文档；
- Live Preview 逐步用 CM6 line/decorations/widget 做标题、段落、inline syntax 的视觉层；
- 保留现有 Rust 安全保存、dirty、自动刷新暂停等边界。

### 计划文档
已新增：`docs/plans/2026-04-28-codemirror-live-preview-editor.md`。

### 下一步
先做 Phase 1：引入 CodeMirror 6 连续编辑器，确保 Enter、方向键、连续换行、Cmd+S 保存都自然可用；之后再做标题/正文视觉与阅读模式对齐。

## 2026-04-28 21:29 CST — 编辑模式迁移到 CodeMirror 6 连续编辑器

### 背景
用户确认按 CodeMirror 6 迁移方案推进。当前 block textarea 原型在方向键、连续换行、跨块光标移动和标题编辑态/预览态一致性上已经暴露架构问题，继续 patch 会不断制造新边角问题。

### 本轮完成
- 安装 CodeMirror 6 最小编辑器依赖：`@codemirror/state`、`@codemirror/view`、`@codemirror/commands`、`@codemirror/lang-markdown`、`@lezer/markdown`。
- 新增 `src/features/editor/MarkdownCodeMirrorEditor.tsx`，编辑模式改为单一连续 CodeMirror Markdown 文档，而不是每个 block 替换成独立 textarea。
- 保留现有阅读模式 MarkdownRenderer、读写切换图标、dirty 状态和 Rust 安全保存链路。
- 给 CodeMirror 行添加第一版 Live Preview 风格装饰：H1/H2/H3 行接近阅读模式标题字号，普通行使用 prose 字体和行高。
- UI 测试改为断言编辑模式只有一个 `.cm-editor`，没有 `.live-preview-block` / 块级 textarea，且通过 CodeMirror dispatch 修改内容后 `Cmd+S` 保存完整 draft。

### 验证
- `npm run check && npm run test && npm run build` 通过。
- macOS 12 WKWebView 兼容扫描通过：`bad_tokens= []`。
- `cargo +stable fmt/test/check/clippy -D warnings` 通过。
- `npm run tauri:build` 通过，生成最新 `.app` bundle。
- 浏览器视觉/交互验证：编辑模式为连续 CodeMirror editor；标题行大标题样式生效；在标题后 Enter、ArrowDown、再次 Enter 能更新同一文档，dirty 状态出现；控制台无 JS error。
- 当前环境的 `screencapture` 对原生窗口返回 `could not create image from display ...`，但系统日志显示打包 app WebKit 主 frame 完成加载；后续如需截图级 native 视觉确认，需要在有可截图显示权限的会话重跑。

### 下一步
- 继续基于 CodeMirror decorations 做更接近 Obsidian 的 active-line 语法显示/非 active-line 语法弱化。
- 逐步移除旧 `features/live-preview` block textarea 原型，避免未来误用。
- 后续再做表格 cell-level editing，不再用 textarea 块编辑假装 WYSIWYG。

## 2026-04-28 22:01 CST — CodeMirror Live Preview 行级样式与 active line

### 背景
CodeMirror 6 已成为主编辑内核后，本轮继续把编辑模式往 Obsidian-like Live Preview 推进：不再恢复 block textarea 原型，而是在同一个连续编辑器里用 decorations 做 Markdown 行级视觉。

### 本轮完成
- 扩展 `MarkdownCodeMirrorEditor` 的 CodeMirror decorations：
  - 当前光标所在行添加 `.cm-md-active-line`；
  - 标题行添加统一 `.cm-md-heading` 和分级 `.cm-md-heading-1..6`；
  - 标题 `#` 标记添加 `.cm-md-heading-marker`，active line 时使用 `.cm-md-active-marker` 强调；
  - 引用、列表、代码围栏、表格行分别添加 `.cm-md-blockquote`、`.cm-md-list`、`.cm-md-code-fence`、`.cm-md-table`；
  - selection 变化时重新计算 active-line decoration，避免光标移动后高亮停留在旧行。
- 清理旧 block textarea 原型：删除 `src/features/live-preview/LivePreviewEditor.tsx`、`markdownBlocks.ts`、`markdownBlocks.test.ts`，并移除旧 `.live-preview-*` / heading textarea 相关 CSS。
- 保留源码模式底层分支、阅读模式 MarkdownRenderer、dirty 状态和 Rust 安全保存链路。

### 测试与验证
- 新增/更新 `src/App.test.tsx`，覆盖：
  - 编辑模式仍是单一 `.cm-editor`；
  - active line 会随 CodeMirror selection 移动；
  - 标题 marker、引用、列表、代码围栏、表格行都能生成对应 Live Preview 样式类；
  - 不再依赖旧 block textarea 类名。
- 已通过：

```text
npm run check
npm run test
npm run build
```

- 测试结果：

```text
16 个前端测试文件通过
46 个前端测试通过
```

- 兼容扫描继续通过：

```text
bad_tokens= []
```

- 浏览器/dev 验证：
  - 编辑模式为单一连续 CodeMirror editor；
  - `# Demo` 标题、引用、列表、代码围栏、表格行有不同样式；
  - 当前行有轻微高亮；
  - CodeMirror selection 移动后 active-line 高亮跟随移动；
  - 控制台无 JS error。
- Rust/Tauri 验证与打包通过：

```text
cargo +stable fmt --manifest-path src-tauri/Cargo.toml
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

### 下一步
- 继续做更细的 CodeMirror inline decorations：加粗/斜体/link marker 的非 active 弱化与 active 显示。
- 后续再做表格 cell-level editing，不回退到 block textarea 架构。

## 2026-04-28 23:11 CST — CodeMirror inline Live Preview decoration

### 背景
上一轮已经把编辑模式稳定在单一 CodeMirror 6 连续编辑器，并补齐 heading/blockquote/list/code fence/table 的行级 Live Preview 样式。这一轮继续推进 inline 级别的 Obsidian-like 体验，让常见行内 Markdown 不再只是普通源码文本。

### 实现
- 采用 TDD：先新增 `adds inline Live Preview decorations for emphasis, code, and links` 测试，并确认它因缺少 `.cm-md-strong` decoration 失败。
- 在 `MarkdownCodeMirrorEditor.tsx` 中新增 inline decoration 收集逻辑：
  - `**bold**` / `__bold__`：正文 span 标记为 `.cm-md-strong`，语法 marker 标记为 `.cm-md-inline-marker .cm-md-strong-marker`。
  - `*italic*` / `_italic_`：正文 span 标记为 `.cm-md-emphasis`，语法 marker 标记为 `.cm-md-inline-marker .cm-md-emphasis-marker`。
  - `` `inline code` ``：内容标记为 `.cm-md-inline-code`，反引号标记为 `.cm-md-inline-marker .cm-md-code-marker`。
  - `[text](url)`：链接文本标记为 `.cm-md-link-text`，URL 标记为 `.cm-md-link-destination`，括号/中括号标记为 `.cm-md-inline-marker .cm-md-link-marker`。
- inline parser 避免使用 lookbehind / named capture 等旧 WebKit 风险正则；继续通过 bundle token scan 保护 macOS 12 WKWebView 兼容性。
- CSS 中新增 inline 视觉：
  - strong 加粗；
  - emphasis 斜体；
  - inline code 浅色胶囊；
  - link text 类链接颜色与下划线；
  - URL 与 Markdown marker 弱化，active line 中 marker 稍微增强。

### 验证
- RED：`npm run test -- src/App.test.tsx -t "adds inline Live Preview decorations"` 初次失败，原因是 `.cm-md-strong` 不存在。
- GREEN：实现后同一 targeted test 通过。
- 前端完整验证通过：
  ```bash
  npm run check && npm run test && npm run build
  ```
  结果：16 个 test files 通过，47 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- 浏览器交互验证通过：
  - 单一 `.cm-editor`；
  - inline strong / emphasis / code / link text / link destination decoration 均存在；
  - active line 中 inline decoration 正常显示；
  - console 无 JS errors。
- 视觉检查确认：
  - bold 加粗；italic 斜体；inline code 有浅色胶囊；link text 像链接；URL/Markdown 标记弱化；顶部工具栏仍简洁稳定。
- Rust/Tauri 验证通过：
  ```bash
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
- 打包产物：
  ```text
  /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
  ```

### 下一步
- 更接近 Obsidian 的 syntax hiding：非 active line 可进一步弱化/隐藏部分 marker，active line 保持可编辑源码感。
- 继续补齐 task checkbox、strikethrough、image/link widget、列表缩进和表格 cell-level editing。

## 2026-04-28 23:50 CST — CodeMirror active-line syntax soft hiding

### 背景
上一轮已经完成 inline Live Preview decoration：strong、emphasis、inline code、link text / URL 与 Markdown marker 均能被分别标记和样式化。这一轮继续向 Obsidian-like Live Preview 推进：当前行保持更强源码可编辑感，非当前行的 Markdown 标记进一步弱化，避免阅读时被语法噪音干扰。

### 实现
- 采用 TDD：先新增 `soft-hides Markdown syntax markers outside the active CodeMirror line`，并确认它因 heading marker 没有 `.cm-md-inactive-marker` 而失败。
- 在 `MarkdownCodeMirrorEditor.tsx` 中根据 active line 为 syntax spans 添加状态类：
  - 当前行 marker：`.cm-md-active-marker`；
  - 非当前行 marker：`.cm-md-inactive-marker`；
  - 当前行 link URL：`.cm-md-active-destination`；
  - 非当前行 link URL：`.cm-md-inactive-destination`。
- heading marker 与 inline marker 统一纳入 active/inactive 状态，不再只有 active line 行高亮。
- CSS 中加入 soft hiding：非当前行 marker / URL 降低颜色权重与 opacity，但不使用 `display: none` 或 replacement widget，避免破坏 CodeMirror selection、光标定位、IME 和编辑稳定性。

### 验证
- RED：`npm run test -- src/App.test.tsx -t "soft-hides Markdown syntax markers"` 初次失败，原因符合预期：`.cm-md-heading-marker` 缺少 `.cm-md-inactive-marker`。
- GREEN：实现后 targeted test 通过。
- 前端完整验证通过：
  ```bash
  npm run check && npm run test && npm run build
  ```
  结果：16 个 test files 通过，48 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- 浏览器交互验证通过：
  - 非当前行 heading marker / inline marker / URL 得到 inactive 类；
  - 切回 inline 行后 marker / URL 得到 active 类；
  - console 无 JS errors。
- 视觉检查确认：
  - 当前行 Markdown 标记比非当前行更明显；
  - 非当前行 `# Heading` 的 `#` 明显弱化但不破坏排版；
  - URL 与 Markdown 标记弱化但仍可读；
  - 顶部工具栏稳定简洁。
- Rust/Tauri 验证通过：
  ```bash
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
- 打包产物：
  ```text
  /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
  ```

### 下一步
- 继续补齐 task checkbox、strikethrough、image/link widget 等 inline/block widgets。
- 表格仍应作为后续重点：从源码表格行编辑逐步走向 cell-level editing。


## 2026-04-29 00:10 CST — CodeMirror task / strikethrough / image Live Preview

### 背景
上一轮完成 active-line syntax soft hiding 后，继续补齐常见 Markdown inline/block preview 能力：任务列表、删除线和图片语法。目标仍是 Obsidian-like：非当前行更像预览，当前行保留源码可编辑感。

### 实现
- 采用 TDD：先新增 `adds task, strikethrough, and inactive image Live Preview decorations`，并确认初次因 `.cm-md-task-marker` 不存在而失败。
- 在 `MarkdownCodeMirrorEditor.tsx` 中扩展 inline decoration：
  - task marker：`- [ ]` / `- [x]` 中的 `[ ]` / `[x]` 标记为 `.cm-md-task-marker`，并区分 `.cm-md-task-unchecked` / `.cm-md-task-checked`；
  - strikethrough：`~~deleted~~` 内容标记为 `.cm-md-strikethrough`，`~~` 标记为 `.cm-md-strikethrough-marker`；
  - image syntax：`![alt](url)` 标记 alt、destination 和 image marker，并为非当前行追加 `ImagePreviewWidget` 图片预览。
- 图片预览只在图片行非 active 时显示；光标进入图片行后隐藏 preview widget，保留 Markdown 源码可编辑。
- 继续复用 active/inactive marker 机制：非当前行 marker/图片 URL 弱化，当前行 URL/marker 更清楚。
- CSS 新增 task marker、删除线、图片 alt / URL、图片预览卡片样式。

### 验证
- RED：`npm run test -- src/App.test.tsx -t "adds task, strikethrough"` 初次失败，原因符合预期：`.cm-md-task-marker` 不存在。
- GREEN：实现后 targeted test 通过。
- 前端完整验证通过：
  ```bash
  npm run check && npm run test && npm run build
  ```
  结果：16 个 test files 通过，49 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- 浏览器交互/视觉验证通过：
  - `.cm-md-task-marker`、`.cm-md-task-checked`、`.cm-md-task-unchecked` 均存在；
  - `deleted note` 有删除线；
  - 非当前图片行显示图片预览卡片；
  - 光标进入图片行后图片 preview widget 隐藏，URL/marker 进入 active 状态；
  - console 无 JS errors。
- 浏览器截图：
  ```text
  /Users/zuiyou/.hermes/profiles/feishu-bot-3/cache/screenshots/browser_screenshot_9c1777cf800c420ba177c8a37dcbb48a.png
  ```
- Rust/Tauri 验证通过：
  ```bash
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
- 打包产物：
  ```text
  /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
  ```

### 下一步
- 任务列表下一轮可继续从“marker 装饰”升级为更像 checkbox 的 replacement/widget，但需要谨慎处理点击切换、selection、undo 和文档修改。
- 继续推进链接预览、图片本地路径安全显示策略，以及表格 cell-level editing。

## 2026-04-29 08:27 CST — CodeMirror task checkbox widget toggle

### 背景
上一轮已经把任务列表从普通源码 marker 装饰到 `.cm-md-task-marker`，但非当前行仍然只是弱化的 `[ ]` / `[x]` 文本。这一轮继续按 Obsidian-like Live Preview 推进：非当前任务行显示可点击 checkbox，当前活动行仍保留原始 Markdown marker，方便直接编辑。

### 实现
- 采用 TDD：先新增 `renders inactive task markers as clickable checkbox widgets that update Markdown text` 回归测试，覆盖非当前行 checkbox、点击后底层 Markdown 更新、dirty 状态以及当前活动行恢复源码 marker。
- 在 `MarkdownCodeMirrorEditor.tsx` 中新增 `TaskCheckboxWidget`：
  - 非当前行把任务 marker 前置为 `role="checkbox"` 的按钮 widget；
  - 点击 checkbox 时通过 CodeMirror transaction 把 `[ ]` / `[x]` 替换为真实 Markdown 文本；
  - widget 带 `aria-checked` / `aria-label`，并在点击后更新按钮状态与 editor focus；
  - `eq` 比较 checked 状态，避免外部 doc/undo 更新后 widget DOM 状态滞后。
- `collectTaskDecorations` 现在同时收集 task marker decoration 与 checkbox metadata，`buildLivePreviewDecorations` 只在非 active line 生成 checkbox widget。
- 修复 task marker 更新范围：checkbox dispatch 使用 `line.from + taskCheckbox.from/to` 的绝对文档位置，避免改错 offset。
- 移除临时的 `taskCheckboxInteractions` DOM event handler，避免与 widget 自身 click handler 重复。
- CSS 补齐 task checkbox 外观：隐藏非当前行原始 marker、用轻量方框/勾选态显示 checkbox，并限制原有 `.cm-md-task-checked` 文本样式不污染 button。
- 更新既有 task/image Live Preview 测试选择器，区分真实 Markdown marker span 与新的 checkbox button。

### 验证
- RED：`npm run test -- src/App.test.tsx -t "clickable checkbox widgets"` 初次失败，原因符合预期：非当前 task marker 尚未生成可交互 checkbox。
- GREEN：实现并修复 absolute range 后，targeted test 通过；随后补充等待 React draft state 同步，使当前活动行 marker 能稳定断言为更新后的 `[x]`。
- 前端完整验证通过：
  ```bash
  npm run check
  npm run test
  npm run build
  ```
  结果：16 个 test files 通过，50 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- Rust/Tauri 验证通过：
  ```bash
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml --check
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
- 本轮验证中发现 `npm run tauri:build` 需要 rustup default toolchain；已执行 `rustup default stable` 后重新打包通过。
- 打包产物：
  ```text
  /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
  ```

### 下一步
- 继续验证 checkbox toggle 与 undo/redo、键盘导航、保存后的磁盘持久化在真实 macOS App 中的交互体验。
- 后续推进链接预览、图片本地路径安全显示策略，以及表格 cell-level editing。

## 2026-04-29 09:06 CST — P0 checkbox toggle save / undo hardening

### 背景
上一轮 checkbox widget 已能切换底层 Markdown，但 P0 真实写作体验里还有两个高风险时序：用户勾选任务后立刻按 `Cmd+S`，以及勾选后立刻 `undo/redo`。如果保存逻辑只读取 React 尚未刷新完成的 `draftContent` / `isDirty` 闭包，就可能误判“没有需要保存的修改”；如果编辑器把自身 onChange 回传的 content 当作外部 prop 变更重新 dispatch，则可能清空或扰乱 CodeMirror redo history。

### 实现
- 采用 TDD：先新增 `saves the latest checkbox toggle even when Cmd+S follows the click immediately`，模拟本地文件打开、进入 CodeMirror 编辑、非当前行点击 checkbox 后立刻触发 `Cmd+S`。
- RED：测试初次失败，`save_markdown_file` 没有被调用，UI 显示“没有需要保存的修改”；根因是 `handleSave` 读到的是 checkbox click 之前的 `isDirty=false` / stale draft 闭包。
- 继续新增 `keeps task checkbox toggles in CodeMirror undo and redo history`，覆盖 checkbox click 进入 CodeMirror history、`undo(view)` 回到 `[ ]`、`redo(view)` 回到 `[x]`。
- RED：undo/redo 测试初次失败在 redo 阶段；根因是 React content prop 可能把编辑器刚 emit 的旧内容当作外部更新重新 dispatch，干扰 redo stack。
- 在 `ReaderApp` 中增加同步 ref：
  - `draftContentRef` 保存最新编辑文本；
  - `isDirtyRef` 保存最新 dirty 状态；
  - `isSavingRef` 阻止重复保存。
- 新增 `updateDraftContent`，让 CodeMirror `onChange` 与 source textarea `onChange` 在 setState 之前同步更新 refs。
- `handleSave` 改为从 refs 读取最新 draft/dirty，即使 `Cmd+S` 紧跟 CodeMirror widget click，也会保存最新 Markdown。
- `MarkdownCodeMirrorEditor` 增加 `pendingEmittedContentsRef`，把由编辑器自身 emit 给 React 的 content 视为内部 ack；对应 prop 回传时跳过外部全量替换，避免 immediate undo 后又被 stale prop 覆盖并破坏 redo history。
- `vitest.setup.ts` 补充 jsdom `Range.getClientRects` polyfill，避免 CodeMirror undo/redo 触发测量时出现测试环境专属异常。
- `loadDocument` 与保存成功路径同步重置 refs，避免切换文件或保存后留下旧 dirty 状态。

### 验证
- Targeted RED/GREEN：
  ```bash
  npm run test -- src/App.test.tsx -t "saves the latest checkbox toggle"
  npm run test -- src/App.test.tsx -t "undo and redo|saves the latest checkbox"
  ```
  结果：immediate-save 测试从预期失败变为通过；undo/redo 测试先在 redo 阶段失败，修复内部 content ack 后通过。
- P0 相关 targeted 测试通过：
  ```bash
  npm run test -- src/App.test.tsx -t "checkbox|CodeMirror editor"
  ```
  结果：3 个相关测试通过。
- 前端完整验证通过：
  ```bash
  npm run check
  npm run test
  npm run build
  ```
  结果：16 个 test files 通过，52 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- Rust/Tauri 验证通过：
  ```bash
  rustup default stable
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml --check
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
  结果：Rust 8 tests 通过，macOS `.app` 打包通过。
- Native launch smoke：
  ```bash
  open -n -a "$PWD/src-tauri/target/release/bundle/macos/MarkdownPreview.app" /tmp/markdownpreview-p0-native.md
  ```
  结果：`markdown-preview` 进程成功启动；当前自动化会话的 Accessibility 窗口计数返回 0，因此本轮只记录 native launch smoke，不声称已完成截图级原生交互验证。
- 打包产物：
  ```text
  /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
  ```

### 下一步
- 继续做 P0 的原生交互层验证：checkbox toggle 后真实 `Cmd+S`、磁盘读回、键盘导航与截图证据。
- 后续推进链接预览、图片本地路径安全显示策略，以及表格 cell-level editing。

## 2026-04-29 09:37 CST — P0 checkbox keyboard activation hardening

### 背景
继续推进 P0 原生交互层验证时，重新打包后的 macOS App 可以通过 `open -n -a ... /tmp/markdownpreview-p0-native.md` 启动，系统日志也显示 WebKit `didFinishLoadForFrame` / `didFinishDocumentLoadForFrame`。但当前自动化会话处于 macOS 锁屏/登录界面，`screencapture` 只能捕获锁屏画面，Accessibility 对 `markdown-preview` 返回窗口数 0。因此本轮不声称完成真实 GUI 点击/截图级验证，改为先补一个可自动化且直接影响原生键盘可用性的 P0 回归：非当前行 task checkbox 必须能通过键盘激活。

### 实现
- 采用 TDD：新增 `toggles inactive task checkbox widgets from the keyboard`。
- RED：测试初次失败；焦点放到 `Draft task` checkbox 后按 Space，底层 CodeMirror doc 仍是 `- [ ] Draft task`，说明当前 widget 只处理 mouse click，键盘激活没有进入同一条 Markdown 更新路径。
- 将 checkbox widget 的切换逻辑提取为 `TaskCheckboxWidget.toggle(view, button)`，click 与 keyboard activation 共用同一条 CodeMirror `dispatch` 路径。
- 为 checkbox widget 增加 `keydown` 监听：Space / Enter 会 `preventDefault`、`stopPropagation`，更新 `[ ]` / `[x]`，然后把焦点还给 CodeMirror editor，避免键盘用户切换 checkbox 后留在小控件上。

### 验证
- Targeted RED/GREEN：
  ```bash
  npm run test -- src/App.test.tsx -t "keyboard|checkbox"
  ```
  结果：新增键盘测试先失败，修复后与 checkbox click / undo-redo / immediate-save 共 4 个 targeted tests 全部通过。
- 前端完整验证通过：
  ```bash
  npm run check
  npm run test
  npm run build
  ```
  结果：16 个 test files 通过，53 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- Rust/Tauri 验证通过：
  ```bash
  rustup default stable
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml --check
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
  结果：Rust 8 tests 通过，macOS `.app` 打包通过。
- Native launch smoke：
  ```bash
  open -n -a "$PWD/src-tauri/target/release/bundle/macos/MarkdownPreview.app" /tmp/markdownpreview-p0-native.md
  ```
  结果：`markdown-preview` 进程成功启动，系统日志显示 WebKit 文档加载完成；截图证据显示当前会话停留在 macOS 锁屏界面，因此真实 GUI 交互验证仍待在解锁显示会话中补做。

### 下一步
- 在解锁/可截图的 macOS 会话中继续 P0 原生验证：真实 checkbox click、Space/Enter 键盘激活、立即 `Cmd+S`、磁盘读回、undo/redo 与截图证据。
- 如果原生 GUI 验证发现问题，继续按 TDD 补回归测试、最小修复、完整验证并提交。

## 2026-04-29 12:52 CST — P0 unsaved read-preview hardening

### 背景
继续做 P0-A 原生 GUI 验证时，重新准备 `/tmp/markdownpreview-p0-native.md` 并启动最新打包 App；但当前可截图桌面仍停留在 macOS 锁屏/登录界面，截图 `/tmp/markdownpreview-native-evidence/p0a-current-session.png` 只显示用户头像、密码输入框与系统状态栏，不是 MarkdownPreview UI。因此本轮仍不声称已完成真实 GUI checkbox / `Cmd+S` / 磁盘读回验证，转而推进一个可自动化且影响编辑体验的 P0-B 问题：用户在 edit mode 修改草稿后，如果不保存就切回 read mode，阅读视图应该预览最新 unsaved draft，而不是回退到上一次保存的 `document.content`。

### 实现
- 采用 TDD：新增 `previews unsaved CodeMirror edits when switching back to read mode`。
- RED：测试初次失败；CodeMirror 草稿改为 `# Unsaved title` 后切回 read mode，页面仍渲染 `# Saved title` / `Original paragraph.`，但 dirty indicator 已显示“未保存”，说明 read mode renderer 仍绑定旧的 saved content。
- 在 `App.tsx` 中引入 `readContent = isDirty ? draftContent : document.content`，read mode 下优先渲染 dirty draft；edit mode 继续使用 `draftContent`。
- 同步修正当前文档搜索依赖，让 read mode 搜索在 dirty preview 中基于 `renderedContent` 重新计算 matches / highlights，避免搜索仍查旧 saved content。

### 验证
- Targeted RED/GREEN：
  ```bash
  npm run test -- src/App.test.tsx -t "previews unsaved|current-document search|CodeMirror editor"
  ```
  结果：新增测试先失败，修复后通过；同轮 targeted 共 3 个 tests 通过。
- 前端完整验证通过：
  ```bash
  npm run check
  npm run test
  npm run build
  ```
  结果：16 个 test files 通过，54 个 tests 通过。
- 兼容扫描通过：
  ```text
  bad_tokens= []
  ```
- Rust/Tauri 验证通过：
  ```bash
  rustup default stable
  cargo +stable fmt --manifest-path src-tauri/Cargo.toml --check
  cargo +stable test --manifest-path src-tauri/Cargo.toml
  cargo +stable check --manifest-path src-tauri/Cargo.toml
  cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
  npm run tauri:build
  ```
  结果：Rust 8 tests 通过，macOS `.app` 打包通过。

### 下一步
- 仍需在解锁/可截图的 macOS 会话里补 P0-A 真实原生 GUI 验证：checkbox click、Space/Enter、立即 `Cmd+S`、磁盘读回、undo/redo 与截图证据。

## 2026-04-29 13:53 CST — 文件导航历史与空白新建 Markdown

### 背景

用户自测确认现有保存功能、回车换行等编辑基础能力可用，并提出两个下一步可用性需求：

- 打开文件后希望能点“后退”回到刚才看的页面（例如主页），再点“前进”回到文件。
- 主页除了最近文件外，需要一个“新建 Markdown”入口，可以从空白文档开始编辑。

### 实现

- 采用 TDD 新增两个 App 级回归测试：
  - `navigates back to the welcome page and forward to the opened document`
  - `starts a new blank Markdown draft from the welcome screen and saves it through Save As`
- 在 `App.tsx` 中加入轻量级文档历史栈，记录每个条目的 `document`、`draftContent`、`isDirty` 和当前 `mode`：
  - 打开文件 / 最近文件 / 拖拽打开会 push 新历史条目。
  - 后退 / 前进会恢复对应页面和草稿状态。
  - 自动刷新使用 `replaceHistory`，避免后台刷新污染历史。
- 顶部工具栏新增低干扰的“后退 / 前进”图标按钮，按可用状态禁用。
- 主页欢迎卡新增“新建 Markdown”按钮：
  - 创建 `Untitled.md` pathless 草稿。
  - 直接进入 CodeMirror edit mode。
  - 保存时走新的 Save As 路径。
- 新增前端 `saveMarkdownFileAs(content)`，对应 Rust/Tauri `save_markdown_file_as` command：
  - 使用原生保存对话框。
  - 支持 `.md/.markdown/.mdown/.mkd`。
  - 未输入扩展名时默认补 `.md`。
  - 写入后复用安全读取流程返回标准 `MarkdownDocument`。
- Rust 侧新增 `write_new_markdown_file` / `normalized_new_markdown_path`，并补充新建保存的单元测试。
- 根据独立 code review 追加两处加固：
  - 新建空白草稿即使内容仍为空，也允许 `Cmd+S` 触发 Save As。
  - Save As 写入前拒绝符号链接目标，避免 `.md` symlink 指向非 Markdown 文件时被先写入再拒绝。

### 验证

- Targeted RED/GREEN：
  ```bash
  npm run test -- src/App.test.tsx -t "navigates back|new blank"
  ```
  结果：新增 2 个 tests 通过。
- 前端完整验证通过：
  ```bash
  npm run check
  npm run test
  npm run build
  ```
  结果：16 个 test files 通过，57 个 tests 通过。
- WebKit 兼容扫描通过：
  ```text
  No risky WebKit tokens found in generated JS chunks
  ```
- Rust/Tauri 验证通过：
  ```bash
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo test --manifest-path src-tauri/Cargo.toml
  cargo check --manifest-path src-tauri/Cargo.toml
  npm run tauri:build
  ```
  结果：Rust 11 tests 通过，macOS `.app` 打包通过。
- Browser/dev 视觉与交互 smoke：
  - `curl -I http://127.0.0.1:5173/` 返回 200。
  - 首页可见“后退 / 前进”控件和“新建 Markdown”按钮，无明显布局重叠。
  - 点击“新建 Markdown”后进入 `Untitled.md` 空白 CodeMirror 编辑器，顶部显示“新建 Markdown · 尚未保存”。
  - 点击“后退”后回到主页，“前进”按钮变为可用。
  - Browser console 无 JavaScript errors。

### 下一步

- 仍需在解锁/可截图的 macOS 会话中补真实原生 Save As 对话框验证：新建空白 Markdown、输入内容、保存到磁盘、读回文件、切回阅读模式截图。
- 后续可继续推进更完整的文档会话体验：未保存切换提醒、关闭窗口前提示、最近文件与历史栈的边界行为。
- 继续推进 P0-B 键盘流与 active-line 稳定性：ArrowUp/ArrowDown、Enter、Backspace/Delete、IME 与 decoration/widget 的协作。


## 2026-04-29 16:30 CST — 可发布轻量阅读器 checkpoint

### 本轮目标

把现有 MarkdownPreview 快速收束成可用的轻量化阅读器：确认双击 / Open With 打开 Markdown、重新打包 macOS App，并准备 GitHub 发布资产。

### 已确认能力

- Finder / Open With 能把 `.md/.markdown/.mdown/.mkd` 交给 MarkdownPreview 打开。
- Tauri bundle 的 `Info.plist` 已包含 `CFBundleDocumentTypes`，角色为 `Viewer`，`LSHandlerRank` 为 `Alternate`。
- 打包后的 App 可直接打开本地 Markdown，而不是停留在 Welcome 页。
- 阅读器核心功能保持可用：低干扰阅读、目录、拖拽打开、最近文件、自动刷新、搜索、轻编辑保存、代码块复制。

### 本轮更新

- 更新 `README.md`，把状态从“准备期”改为当前可下载/可使用的轻量阅读器说明。
- 增加安装与使用说明：解压 zip、拖到 `/Applications`、通过 Finder `打开方式` 或默认关联打开。
- 将 `dist-release/` 加入 `.gitignore`，避免 release zip 被误提交进源码仓库。
- 重新生成 macOS App bundle 和可上传 GitHub Release 的 zip 包。

### 验证

已通过：

```text
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

测试结果：

```text
16 个前端测试文件通过
57 个前端测试通过
11 个 Rust 测试通过
```

打包产物：

```text
/Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app
/Users/zuiyou/github/MarkdownPreview/dist-release/MarkdownPreview-0.1.0-macos.zip
```

Release zip SHA-256：

```text
f21d9058ce08973523ded853039311c1731bc1b4742563749b480fbdcc0830bf
```

真实 macOS App smoke：

- 使用 `open -n -a MarkdownPreview.app /tmp/markdownpreview-release-smoke.md` 打开测试文件。
- 截图确认 App 内顶部显示 `markdownpreview-release-smoke.md`，正文显示 `Release Smoke Works`，不是 Welcome 示例页。
- 截图路径：

```text
/tmp/markdownpreview-release-smoke-2.png
```

### 发布阻塞

当前机器没有可用 GitHub 认证：未检测到 `gh`、`GITHUB_TOKEN`、GitHub credential helper 或可用 SSH 登录。因此源码推送、仓库创建和 GitHub Release 上传需要先补 GitHub 认证或提供目标远端。

建议下一步：配置 GitHub token/SSH 后，推送当前 `main`，创建 `v0.1.0` release，并上传 `MarkdownPreview-0.1.0-macos.zip`。


## 2026-04-29 16:40 CST — 正式命名为 Typica

### 决策

项目正式命名为 **Typica**。

命名理由：

- 比 `MD Reader` 更能覆盖当前已完成的阅读 + 轻编辑 + 保存能力。
- 保留 type / typography / Typora-like 的排版气质。
- 相比 `Linea`、`Mira`、`Vellum`、`Marka`、`MarkPad` 等候选，未发现强势 Markdown 桌面编辑器重名风险。
- GitHub 目标仓库确定为 `https://github.com/kidrauhl123/Typica`。

### 本轮改名范围

- Tauri product name：`Typica`
- macOS bundle identifier：`com.zuiyou.typica`
- App window title：`Typica`
- npm package name：`typica`
- Cargo package/binary name：`typica`
- README 中安装包和 App 名称更新为 Typica。

### 注意

历史开发日志中的 `MarkdownPreview` 保留为历史记录，不批量改写，以免破坏之前验证命令、截图路径和问题记录的可追溯性。


## 2026-04-29 17:59 CST — Typica 改名构建验证

### 已完成

- 完成从 MarkdownPreview 到 Typica 的产品级改名。
- 重新生成 Cargo lockfile，二进制名变为 `typica`。
- 重新打包 macOS App：`Typica.app`。
- 重新生成 GitHub Release 资产：`Typica-0.1.0-macos.zip`。

### 验证

已通过：

```text
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

测试结果：

```text
16 个前端测试文件通过
57 个前端测试通过
11 个 Rust 测试通过
```

打包产物：

```text
/Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/Typica.app
/Users/zuiyou/github/MarkdownPreview/dist-release/Typica-0.1.0-macos.zip
```

Release zip SHA-256：

```text
2be33d0b09318e920aae9fae5b5e5d5a0f09b8b5e3d5dd469758263f1237fa93
```

Info.plist 确认：

```text
CFBundleName = Typica
CFBundleIdentifier = com.zuiyou.typica
CFBundleDocumentTypes 包含 md / markdown / mdown / mkd
```

真实 macOS App smoke：

- 使用 `open -n -a Typica.app /tmp/typica-release-smoke.md` 打开测试文件。
- 截图确认 macOS menu bar 显示 `Typica`，窗口标题显示 `Typica`。
- App 内顶部显示 `typica-release-smoke.md`，正文显示 `Typica Smoke Works`。
- 截图路径：

```text
/tmp/typica-release-smoke.png
```


## 2026-04-29 19:08 CST — 修复 Finder 打开方式/双击关联

### 用户反馈

用户下载测试后发现双击本机 `.md` 文件仍不能用 Typica 打开，Finder “打开方式”里也看不到 Typica。

### 排查结果

- `/Applications/Typica.app` 已存在，且 `Info.plist` 包含 Markdown 文件关联。
- 但 LaunchServices 把未签名的 `/Applications/Typica.app` 标记为 `launch-disabled`。
- `spctl --assess` 返回 `rejected` / `source=no usable signature`，确认未签名会影响 Finder/Open With 注册可见性。
- 旧的 Downloads/AppTranslocation 版本也在 LaunchServices 数据库里留下了历史记录，增加了 Finder 识别混乱。

### 已修复

- 对 `/Applications/Typica.app` 做 ad-hoc 签名：

```bash
codesign --force --deep --sign - /Applications/Typica.app
```

- 重新注册 LaunchServices：

```bash
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f /Applications/Typica.app
```

- 用 Swift 调用 LaunchServices，把 Typica 设置为 Markdown UTI 的默认 Viewer/Editor：
  - `com.zuiyou.typica.markdown`
  - `net.daringfireball.markdown`
- 更新 `src-tauri/tauri.conf.json`：
  - Markdown association 从 `Viewer`/`Alternate` 改为 `Editor`/`Default`。
  - 增加 `com.zuiyou.typica.markdown` exported type。
- 重新对 release bundle 做 ad-hoc 签名并生成 zip。
- README 增加 Finder “打开方式”不可见时的 `lsregister` 修复命令。

### 验证

- `/Applications/Typica.app` ad-hoc 签名后，LaunchServices 记录不再带 `launch-disabled`。
- `open /tmp/typica-handler-test.md` 能通过默认 handler 启动 `/Applications/Typica.app/Contents/MacOS/typica`。
- 新 release zip SHA-256：

```text
3cc98279104952b9dda47ba93d101d0cbdf0f9eb31576068f3acd708af27d6f5
```

### 注意

Ad-hoc 签名不是 Apple Developer ID 公证，Gatekeeper 首次打开仍可能提示风险；但它能避免“完全未签名”导致的 LaunchServices `launch-disabled`，让 Finder/Open With 更稳定识别 Typica。


## 2026-04-29 19:54 CST — 编辑/阅读视觉一致性第一轮

### 用户反馈

用户明确指出 Typica 的目标不是普通的编辑/阅读双模式，而是接近 Obsidian 的所见即所得：编辑模式与阅读模式的文本格式应几乎完全一致。当前 CodeMirror 编辑态和阅读态在字号、标题比例、行高、页面边框、语法标记可见性上仍有明显差异。

### 变更

- 新增 `src/features/editor/livePreviewVisualConsistency.test.ts`，用回归测试锁定 Live Preview 与阅读态的基础视觉约束。
- CodeMirror 编辑面板去掉独立卡片/textarea 感：无边框、无阴影、透明背景，回到同一页宽和同一版心。
- 编辑态正文统一为阅读态字体栈、字号、行高、字距：
  - `ui-serif, 'Songti SC', 'Noto Serif CJK SC', 'Iowan Old Style', Georgia, serif`
  - `17px`
  - `line-height: 1.78`
- 编辑态 H1/H2/H3/H4-H6 的字号、间距、字重、行高向阅读态收敛，避免原先 H1/H2 在编辑模式中过大。
- H2 增加与阅读态一致的下边框。
- blockquote/list 的间距和行高向阅读态收敛。
- 非当前行的 Markdown 语法标记进一步折叠：标题 `#`、加粗/链接等标记、链接/图片目标地址在非活动行 `font-size: 0; opacity: 0;`，当前行仍显示 Markdown 源码，接近 Obsidian 的“光标所在行显示语法，其它行近似阅读结果”。

### 验证

```bash
export PATH=/Users/zuiyou/.nvm/versions/node/v24.15.0/bin:$HOME/.cargo/bin:$PATH
npm run check
npm run test
npm run build
```

结果：

- TypeScript check 通过。
- Vitest：17 个测试文件、60 个测试全部通过。
- Vite production build 通过。

### 后续

这只是 Obsidian-like 所见即所得的第一轮视觉对齐。下一步需要继续做结构级一致性：列表缩进/marker、代码块渲染、表格/图片在编辑态的块级预览、光标行展开与非光标行折叠的更精细行为。


## 2026-04-29 20:28 CST — Live Preview 行内标记按光标范围展开

### 用户反馈

用户自测后指出：编辑态字体仍没有完全贴近阅读态；并且 Obsidian-like 行内预览不应以“整行”为单位展开 Markdown 源码。比如 `**加粗**`，光标不在这段加粗语法里时应该显示为加粗文本；只有点到这段加粗内容附近时，才显示两侧 `**`。

### 变更

- 新增 App 级回归测试，覆盖“同一活动行里，光标不在加粗/链接范围内时，行内 Markdown marker 仍保持隐藏；光标进入对应语法范围后才展开”。
- 将 CodeMirror Live Preview 的行内语法展开逻辑从“当前行全部展开”改成“当前光标所在 Markdown range 才展开”：
  - 加粗/斜体/删除线；
  - 行内代码；
  - 链接 label + destination；
  - 图片 alt + destination；
  - task checkbox marker。
- 保留当前块/当前行的编辑焦点提示，但不再因为一行被选中就把这一行所有 `**`、`[]()` 等源码都露出来。
- 进一步收紧 CodeMirror 文本层继承，显式让 `.cm-content`、`.cm-line` 继承阅读态字体、字号、行高和字距，避免 CodeMirror 默认样式覆盖阅读态 typography。
- 移除活动行对所有行内 marker 的 CSS 兜底展开，改为只由 `.cm-md-active-marker` 控制精确展开。

### 验证

```bash
export PATH=/Users/zuiyou/.nvm/versions/node/v24.15.0/bin:$HOME/.cargo/bin:$PATH
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
git diff --check
```

结果：

- TypeScript check 通过。
- Vitest：17 个测试文件、61 个测试全部通过。
- Vite production build 通过。
- Rust 测试：11 个通过。
- `git diff --check` 通过。

### 后续

行内 Live Preview 已从“行级展开”推进到“范围级展开”。下一步建议继续处理块级预览：列表缩进/marker、代码块非活动态渲染、表格/图片块级预览，以及更完整的当前块展开机制。


## 2026-04-29 20:54 CST — Live Preview 代码块按块级预览

### 目标

继续推进 Obsidian-like Live Preview：从上一轮“行内语法按光标范围展开”继续扩展到块级 Markdown。优先处理 fenced code block，让非光标所在代码块更接近阅读态代码卡片，只有光标进入代码块时才回到源码编辑状态。

### 变更

- 新增 App 级回归测试：覆盖 fenced code block 作为一个整体 block 被识别。
- CodeMirror Live Preview 增加 fenced code block 扫描：
  - 支持 ``` 和 ~~~ fence；
  - 识别起止 fence；
  - 光标位于代码块内部时，整个代码块标记为 active；
  - 光标位于代码块外部时，整个代码块标记为 inactive。
- 新增 block-level class：
  - `cm-md-code-block`
  - `cm-md-code-block-body`
  - `cm-md-code-fence-marker`
  - `cm-md-code-block-active`
  - `cm-md-code-block-inactive`
- 非活动代码块隐藏 fence marker 行，代码内容行使用阅读态 code block 的 monospace 字号/行高和 `var(--code-bg)` 背景。
- 活动代码块保留源码编辑感，用轻量背景提示当前编辑块。
- 新增 CSS 回归测试，锁定 inactive code block 与 rendered code card 的基础视觉约束。

### 验证

```bash
export PATH=/Users/zuiyou/.nvm/versions/node/v24.15.0/bin:$HOME/.cargo/bin:$PATH
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
git diff --check
```

结果：

- TypeScript check 通过。
- Vitest：17 个测试文件、63 个测试全部通过。
- Vite production build 通过。
- Rust 测试：11 个通过。
- `git diff --check` 通过。

### 后续

下一步继续块级预览：列表缩进/marker 对齐、表格 inactive preview、图片块级预览，以及最终把“当前行”升级成更完整的“当前块展开”。

## 2026-04-29 21:19 CST — Live Preview 列表 marker 预览对齐

- 目标：继续推进 Obsidian-like Live Preview，让无序/有序列表在光标不在 marker 上时更像阅读态列表，而不是暴露 Markdown 源码符号。
- 实现：
  - 为 CodeMirror 列表行新增 list marker range 识别，覆盖 `- `、`* `、`+ `、`1. ` / `1) ` 等 marker。
  - 光标不在列表 marker 范围内时，隐藏源码 marker，并插入阅读态 bullet/number preview widget；光标进入 marker 范围时恢复源码编辑。
  - 增加列表层级 class，给二级列表保留独立缩进样式，为后续多级列表/任务列表继续细化打基础。
  - CSS 中补齐 inactive list marker 的阅读态 bullet、缩进和行高规则。
- 测试：
  - 新增 App 行为回归测试，确认 inactive list marker 被折叠为 preview bullet，active marker 可展开编辑。
  - 新增 Live Preview CSS 回归测试，锁定列表缩进、bullet widget 和 inactive marker 折叠规则。
  - 验证通过：`npm run check`、`npm run test`、`npm run build`、`cargo test --manifest-path src-tauri/Cargo.toml`、`git diff --check`。
- 结果：前端 17 个测试文件 / 65 个测试通过，Rust 11 个测试通过。
- 后续：列表还可以继续增强任务 checkbox 与普通 list marker 的组合、多级列表更精细的缩进/marker 样式，以及有序列表数字连续性。

## 2026-04-29 21:33 CST — Live Preview 表格 inactive preview

- 目标：继续推进 Obsidian-like Live Preview，让 Markdown 表格在光标不在表格块内时显示为接近阅读态的表格，而不是多行 `|` 源码。
- 实现：
  - 新增 Markdown table block 识别：以表头行 + separator 行为起点，收集连续表格行，并跳过 fenced code block 内部。
  - 光标不在表格块内时，隐藏整块表格源码行，并插入 `cm-md-table-preview` 表格 widget。
  - 光标进入表格任意行时，整个表格块恢复源码编辑状态，并标记为 active table block。
  - CSS 增加 inactive 表格 preview 的边框、圆角、表头、单元格间距和 active source 背景规则。
- 测试：
  - 新增 App 行为回归测试，验证 inactive 表格显示 preview、源码行隐藏，active 表格恢复源码编辑。
  - 新增 Live Preview CSS 回归测试，锁定 inactive table card 与 active table source 样式。
  - 验证通过：`npm run check`、`npm run test`、`npm run build`、`cargo test --manifest-path src-tauri/Cargo.toml`、`git diff --check`。
- 结果：前端 17 个测试文件 / 67 个测试通过，Rust 11 个测试通过。
- 后续：表格 preview 目前先覆盖基础 pipe table；后续可继续增强对齐符号 `:---:` 的居中/右对齐、表格内 inline Markdown 渲染、以及复杂表格编辑时的当前单元格体验。

## 2026-04-29 22:08 CST — Obsidian-like 可编辑表格 MVP

- 目标：把上一轮“表格 inactive preview / active 退回源码”升级为更接近 Obsidian 的结构化表格编辑体验。
- 实现：表格 preview widget 改为可编辑控件，表头和单元格以 rendered table 形式展示；直接在单元格输入会通过 CodeMirror transaction 同步回底层 Markdown 源码。
- 实现：新增表格操作按钮，先支持添加行、添加列、删除最后一列；变更会重新序列化 Markdown pipe table，并保留 CodeMirror undo/dirty 机制。
- 实现：表格解析记录块级 from/to 范围，更新时整块替换；表格内 `|` 会转义，换行会折叠为空格。
- 样式：新增表格工具条和单元格输入样式，让表格保持阅读态外观，聚焦单元格时用细下划线提示编辑状态。
- 测试：新增 App 级回归覆盖单元格直接编辑、添加行、添加列、删除列并同步 Markdown；更新 CSS 视觉契约测试。
- 验证：`npm run check`、`npm run test`、`npm run build`、`cargo test --manifest-path src-tauri/Cargo.toml`、`git diff --check` 全部通过；前端 17 个测试文件、67 个测试通过；Rust 11 个测试通过。

## 2026-04-29 23:34 CST — 可编辑表格键盘与定向删行删列

- 目标：继续把 Typica 表格编辑推向 Obsidian-like 结构化编辑，而不是退回 Markdown 源码。
- 实现：渲染表格单元格支持 `Tab` / `Shift+Tab` 在单元格间前后移动焦点，避免按键落回 CodeMirror 文档层。
- 实现：单元格内按 `Enter` 会新增一行，并通过整块表格 CodeMirror transaction 同步 Markdown。
- 实现：每个 body row 增加定向删除行按钮；每个表头列增加定向删除列按钮，同时保留工具条里的添加行/添加列/删除最后一列入口。
- 样式：新增表头/行内控制布局与轻量删除按钮样式，保持 rendered table 编辑感。
- 测试：新增 App 级回归覆盖 Tab/Shift+Tab 焦点移动、Enter 新增行、删除第 N 行、删除第 N 列；扩展 CSS 视觉契约测试。
- 验证：`npm run check`、`npm run test`、`npm run build`、`cargo test --manifest-path src-tauri/Cargo.toml`、`git diff --check` 全部通过；前端 17 个测试文件、68 个测试通过；Rust 11 个测试通过。

## 2026-04-30 00:08 CST — 安全 Raw HTML 兼容

### 背景

用户确认表格对齐语法不是当前优先级，希望优先贴近 Obsidian 对真实世界 Markdown 的兼容能力。Raw HTML 是 GitHub README、技术文档和 Obsidian 笔记中更常见的内容形态。

### 已完成

- 使用 TDD 新增 `MarkdownRenderer.html.test.tsx`：先验证 raw HTML 默认被转义，形成红灯。
- 引入 `rehype-raw` 与 `rehype-sanitize`，在 `MarkdownContent` 中开启安全 raw HTML 渲染。
- 增加 sanitizer 白名单，支持常用 HTML：`br`、`hr`、`details`、`summary`、`kbd`、`sub`、`sup`、`div align`、`span`、`img` 等。
- 保留安全边界：移除 `script`、事件属性如 `onerror`、`style` 属性和 `javascript:` 链接。
- 为 raw HTML 常用元素补齐阅读态样式：`details/summary` 折叠卡片、`kbd` 键帽、`sub/sup`。
- 扩展 CSS 视觉契约测试，锁定 raw HTML 元素的排版质量。

### 验证

```text
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
git diff --check
```

结果：

```text
前端：18 个测试文件全部通过，71 个测试通过
Rust：11 个测试通过
npm run build：通过，仍有 Vite chunk >500 kB warning
```

## 2026-04-30 11:20 CST — Live Preview 点击命中与源码逃生通道

### 背景

用户反馈 Typica 当前编辑体验仍然很差，鼠标有时点不到想编辑的位置。根因方向不是单纯 CSS 美观问题，而是 Obsidian-like Live Preview 把 Markdown 源码折叠成阅读态后，CodeMirror 的鼠标命中会受到隐藏 marker、inline destination、decorative widget 的影响。

### 已完成

- 调整列表 bullet preview widget 与图片 preview widget 的 `ignoreEvent()`：装饰性 widget 不再吞掉鼠标事件，让点击能回到 CodeMirror 文档层处理。
- 为 inactive Markdown marker / link-image destination 增加 `pointer-events: none`，避免不可见源码占位抢鼠标命中。
- 新增“源码”编辑入口：在实时预览编辑态可一键切换到原始 Markdown textarea，遇到 Live Preview 命中不准或复杂结构时可以精确编辑；再点“实时预览”回到 Obsidian-like 编辑。
- 新增 App 级回归测试，覆盖源码编辑逃生通道和实时预览之间内容保持一致。
- 更新 CSS 视觉契约测试，锁定 inactive marker 不拦截鼠标事件。

### 验证

```bash
export PATH=/Users/zuiyou/.nvm/versions/node/v24.15.0/bin:$HOME/.cargo/bin:$PATH
npm run check
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
git diff --check
```

结果：

- TypeScript check 通过。
- Vitest：18 个测试文件、72 个测试全部通过。
- Vite production build 通过，仍有 chunk >500 kB warning。
- Rust 测试：11 个通过。
- `git diff --check` 通过。

### 后续

这轮先修“点不到”的明显交互坑，并补上源码精确编辑兜底。下一步如果要继续逼近 Obsidian，需要做真正的点击命中映射：点击 rendered-like 文本/块时，主动把光标映射到对应 Markdown 源码 range，并在复杂块内只展开当前目标范围。


## 2026-04-30 11:48 CST — 设置默认编辑模式与轻量启动动画

用户反馈：希望新增“设置”入口，先允许调整默认编辑模式；实时预览应标注 Beta 并说明仍在开发。同时不喜欢启动时显示醒目的“加载中/正在启动”大字，启动占位应改成低干扰的小转圈。

实现：
- 顶部工具栏新增“设置”齿轮按钮。
- 设置弹窗新增“默认编辑模式”：
  - 实时预览 Beta（默认保持现有行为，适合轻量编辑，并提示仍在开发中）。
  - 源码模式（适合稳定、精确编辑）。
- 默认编辑模式持久化到 `localStorage` 的 `typica.defaultEditMode`，新建 Markdown 与从阅读态点击“编辑”会按该偏好进入对应编辑模式。
- 保留编辑态中的“源码/实时预览”切换作为即时逃生通道。
- `index.html` 启动 fallback 从大标题说明改为小号居中 spinner；错误信息仍会写入底部小字号 `boot-error`，方便排查脚本加载失败。

验证：
- `npm run check` ✅
- `npm run test` ✅（18 个测试文件 / 74 个测试通过）
- `npm run build` ✅
- `cargo test --manifest-path src-tauri/Cargo.toml` ✅（11 个测试通过）
- `git diff --check` ✅

后续建议：
- 设置页后续可继续加：主题默认值、目录默认显示、自动刷新开关、启动时恢复上次文件等。
