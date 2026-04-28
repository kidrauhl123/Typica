# CodeMirror Live Preview Editor Migration Plan

> **For Hermes:** Use test-driven-development and tauri-react-desktop-app skills when implementing this plan. The current block-textarea editor should be treated as a prototype to replace, not as a foundation to keep patching.

**Goal:** Replace the current block-level textarea swap editor with a continuous CodeMirror 6 Markdown editor that can become Obsidian-like Live Preview.

**Architecture:** Keep the existing React Markdown renderer for pure reading mode, but make edit mode a single persistent CodeMirror 6 document. Live Preview should be implemented with CodeMirror syntax-aware line/decorations and widgets, not by replacing rendered Markdown blocks with separate textareas.

**Tech Stack:** React, TypeScript, Tauri 2, CodeMirror 6 (`@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/lang-markdown`, `@lezer/markdown`). Continue avoiding `shiki`, `@shikijs`, `remark-gfm`, and `gfm-autolink` unless WKWebView compatibility is proven.

---

## Why this migration is needed

The current implementation in `src/features/live-preview/LivePreviewEditor.tsx` parses Markdown into blocks, renders inactive blocks via `MarkdownContent`, and swaps the active block to a controlled textarea. This cannot naturally match Obsidian because:

1. **It is not one editor surface.** Each block has its own DOM/focus/selection lifecycle.
2. **Keyboard navigation is missing.** ArrowDown from a one-line heading stays inside the heading textarea; there is no editor-level selection model to move into the next block.
3. **Continuous newlines are unnatural.** Enter only inserts `\n` inside the active block's local textarea. It does not create/focus a real following paragraph block.
4. **Typography is duplicated.** Read mode styles live in `markdown.css`, active editor styles live separately in `app.css`, so heading/paragraph metrics diverge.
5. **Obsidian's public architecture points to CodeMirror 6.** Obsidian itself is not open source, but its official docs say the Markdown editor is powered by CodeMirror 6 and Live Preview customization uses CM6 editor extensions/decorations.

## Public Obsidian research notes

- Obsidian app source is not public. `obsidianmd/obsidian-releases` states: “Obsidian is not open source software and this repo DOES NOT contain the source code of Obsidian.”
- Obsidian plugin API exposes CodeMirror 6 extension hooks.
- Current public `obsidian-api` package metadata includes CM6 peer dependencies such as `@codemirror/state` and `@codemirror/view`.
- We should learn from the public architecture, not inspect/decompile proprietary app internals.

---

## Migration phases

### Phase 1 — Prove a continuous editor core

**Objective:** Add CodeMirror 6 edit mode while preserving existing read mode and safe save path.

**Files:**
- Create: `src/features/editor/MarkdownCodeMirrorEditor.tsx`
- Create: `src/features/editor/MarkdownCodeMirrorEditor.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`
- Modify: `src/styles/app.css`
- Modify: `package.json`, `package-lock.json`

**TDD acceptance:**
- Edit mode renders one editor root, not multiple block textareas.
- Typing updates `draftContent`.
- `Cmd+S` saves the full draft through existing `save_markdown_file`.
- Pressing Enter in a heading creates a new editable line in the same editor.
- ArrowDown from heading can move to the next visual/text line because CodeMirror owns selection.

**Implementation outline:**
1. Install CM6 packages:
   ```bash
   npm install @codemirror/state @codemirror/view @codemirror/commands @codemirror/lang-markdown @lezer/markdown
   ```
2. Create a React wrapper that owns an `EditorView` in a `ref` container.
3. Initialize with:
   - `doc: content`
   - `markdown()` language support
   - `keymap.of([...defaultKeymap, ...historyKeymap])`
   - `EditorView.updateListener.of(update => update.docChanged && onChange(update.state.doc.toString()))`
4. On external `content` prop changes, update the CM document only when it differs from the current editor doc, preserving selection where possible.
5. Replace `LivePreviewEditor` usage in edit mode with this CM editor behind a feature branch/commit.
6. Keep `MarkdownRenderer` unchanged for read mode.

### Phase 2 — Match reading typography at line level

**Objective:** Use CodeMirror line decorations to make Markdown headings visually match read mode while remaining editable.

**Files:**
- Create: `src/features/editor/livePreviewDecorations.ts`
- Create: `src/features/editor/livePreviewDecorations.test.ts`
- Modify: `src/features/editor/MarkdownCodeMirrorEditor.tsx`
- Modify: `src/styles/app.css` or new `src/styles/editor.css`

**TDD acceptance:**
- `# Heading` line receives a CM class for H1.
- `## Heading` receives H2 class.
- Plain paragraph lines receive prose class.
- Read-mode and edit-mode heading sizes share CSS tokens/custom properties.

**Implementation outline:**
1. Extract shared typography CSS variables from `markdown.css`, e.g. heading font family, h1 size, h2 size, line heights.
2. Add CM theme classes:
   - `.cm-md-heading-1`
   - `.cm-md-heading-2`
   - `.cm-md-paragraph`
3. Use a CM `ViewPlugin` or `StateField` that scans visible lines and applies line decorations based on Markdown heading markers.
4. Keep source markers visible near the cursor initially; do not hide syntax yet.

### Phase 3 — Obsidian-like syntax visibility

**Objective:** Outside the current cursor/selection block, reduce or hide Markdown syntax while keeping the actual CM document as source of truth.

**Files:**
- Modify: `src/features/editor/livePreviewDecorations.ts`
- Add tests for active-line vs inactive-line behavior.

**TDD acceptance:**
- Active heading line shows `#` marker and large heading text.
- Inactive heading line can visually de-emphasize syntax without mutating document text.
- Bold/italic/code syntax can be styled or hidden in a controlled way later.

**Implementation outline:**
1. Start only with headings. Do not attempt all Markdown syntax at once.
2. Use decorations rather than DOM mutation.
3. Avoid replace widgets until basic keyboard behavior is stable.

### Phase 4 — Search and save integration

**Objective:** Make existing search and save behavior work naturally with read/edit modes.

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/features/search/*` or add CM search integration.
- Update tests.

**TDD acceptance:**
- Read mode search still searches rendered DOM.
- Edit mode search searches CM document without forcing read mode.
- `Cmd+S` works from inside CM editor.
- Dirty and auto-refresh protections remain unchanged.

### Phase 5 — Remove old block editor prototype

**Objective:** Delete the block-textarea Live Preview implementation once CM edit mode covers core behavior.

**Files:**
- Remove: `src/features/live-preview/LivePreviewEditor.tsx`
- Remove or archive: `src/features/live-preview/markdownBlocks.ts`
- Update tests.

**TDD acceptance:**
- No UI test depends on block textareas.
- Edit mode has no `.live-preview-block` textarea swap behavior.
- Full frontend and Tauri verification pass.

---

## Verification commands

Frontend:
```bash
npm run check
npm run test
npm run build
python3 - <<'PY'
from pathlib import Path
bad=[]
for p in Path('dist/assets').glob('*.js'):
    s=p.read_text(errors='ignore')
    hits=[tok for tok in ['(?<','(?<=','(?<!','shiki','@shikijs','gfm-autolink'] if tok in s]
    if hits:
        bad.append((str(p),hits))
print('bad_tokens=', bad)
PY
```

Tauri:
```bash
export RUSTUP_HOME=/Users/zuiyou/.rustup CARGO_HOME=/Users/zuiyou/.cargo HOME=/Users/zuiyou PATH=/Users/zuiyou/.cargo/bin:$PATH
cargo +stable fmt --manifest-path src-tauri/Cargo.toml
cargo +stable test --manifest-path src-tauri/Cargo.toml
cargo +stable check --manifest-path src-tauri/Cargo.toml
cargo +stable clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri:build
```

Native visual verification:
```bash
open -n -a /Users/zuiyou/github/MarkdownPreview/src-tauri/target/release/bundle/macos/MarkdownPreview.app /tmp/codemirror-editor-test.md
```

Must verify in real App:
- Enter from heading creates a usable next line.
- ArrowDown from heading moves into following line/paragraph.
- Multiple Enter presses remain fluid.
- Heading in edit mode visually matches reading mode closely.
- `Cmd+S` persists file to disk.
- No blank WKWebView on macOS 12.

---

## Non-goals for first migration commit

- Full Obsidian syntax hiding for every Markdown construct.
- Rendered table cell editing.
- ProseMirror/Milkdown full WYSIWYG.
- Reintroducing Shiki or `remark-gfm`.
- Decompiled Obsidian implementation details.

## Decision

Stop investing in the block-level textarea-swap implementation for core editing behavior. It is useful as an experiment, but the next real editor milestone should be CodeMirror 6 continuous Markdown editing, then syntax-aware Live Preview decorations layered on top.
