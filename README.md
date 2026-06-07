# Typica

一个 **Typora 式轻量 Markdown 阅读器**：双击 `.md` / `Open With`，直接进入漂亮、克制、沉浸的排版阅读体验。

## 当前可用能力

- macOS 桌面 App（Tauri 2 + React + TypeScript + Vite）
- 双击 / Finder `Open With` 打开本地 Markdown
- 拖拽 `.md/.markdown/.mdown/.mkd` 到窗口打开
- GitHub Flavored Markdown 子集：表格、任务列表、删除线
- 本地相对路径图片展示
- Typora-like 阅读排版，浅色 / 深色主题
- 低干扰顶部栏、右侧目录、当前文档搜索（`Cmd/Ctrl+F`）
- 最近打开文件列表
- 当前文件外部修改后自动刷新
- 源码编辑模式、`Cmd/Ctrl+S` 安全保存、另存为新 Markdown
- 代码块复制按钮

## 安装 / 使用

### 下载应用包

当前本地 release 产物：

```text
dist-release/Typica-0.1.1-macos-arm64.dmg
```

打开 DMG 后把 `Typica.app` 拖到 `Applications`，然后：

1. 右键任意 `.md` 文件 → `打开方式` → `Typica`。
2. 如需默认双击打开：选中 `.md` 文件 → `显示简介` → `打开方式` 选择 `Typica` → `全部更改…`。
3. 也可以直接把 Markdown 文件拖进窗口。

> 当前包使用 ad-hoc 本地签名，但未做 Apple Developer ID 公证。首次打开如果被 Gatekeeper 拦截，请在 Finder 中右键 App 选择“打开”，或在系统设置的隐私与安全里允许打开。

如果 Finder 的“打开方式”里暂时看不到 Typica，把 App 放进 `/Applications` 后执行一次：

```bash
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f /Applications/Typica.app
```

## 本地开发

```bash
npm install
npm run dev
npm run test
npm run test:tauri
npm run build
npm run tauri:build
```

如果 shell 找不到 Node/Cargo，当前机器可临时加入：

```bash
export PATH=/Users/zuiyou/.nvm/versions/node/v24.15.0/bin:$HOME/.cargo/bin:$PATH
```

## 验证命令

```bash
npm run check
npm run test
npm run build
npm run test:tauri
npm run tauri:build
```

## 产品定位

第一版不是知识库，也不是工程师工具外壳；核心目标是：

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
5. **阅读体验优先，编辑能力保持轻量克制**

## 后续方向

- 恢复兼容旧 WKWebView 的代码高亮方案
- Mermaid / KaTeX / callout
- 正式 App 图标
- Apple Developer ID 签名与公证
- GitHub Actions 自动构建 release 包
