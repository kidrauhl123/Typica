use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{DragDropEvent, Emitter, WebviewEvent};
use tauri_plugin_dialog::DialogExt;

const MAX_MARKDOWN_BYTES: u64 = 10 * 1024 * 1024;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct MarkdownDocument {
    path: String,
    file_name: String,
    base_dir: String,
    content: String,
    is_sample: bool,
}

#[tauri::command]
async fn open_markdown_file(app: tauri::AppHandle) -> Result<Option<MarkdownDocument>, String> {
    let selected = app
        .dialog()
        .file()
        .set_title("打开 Markdown")
        .add_filter("Markdown", &["md", "markdown", "mdown", "mkd"])
        .blocking_pick_file();

    let Some(selected) = selected else {
        return Ok(None);
    };

    let path_buf = selected
        .into_path()
        .map_err(|_| "无法解析所选文件路径".to_string())?;

    read_selected_markdown_file(path_buf).map(Some)
}

#[tauri::command]
async fn open_dropped_markdown_file(path: String) -> Result<MarkdownDocument, String> {
    read_selected_markdown_file(PathBuf::from(path))
}

fn is_markdown_extension(extension: &str) -> bool {
    matches!(
        extension.to_ascii_lowercase().as_str(),
        "md" | "markdown" | "mdown" | "mkd"
    )
}

fn is_markdown_path(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(is_markdown_extension)
        .unwrap_or(false)
}

fn read_first_markdown_file(paths: &[PathBuf]) -> Result<Option<MarkdownDocument>, String> {
    let Some(path) = paths.iter().find(|path| is_markdown_path(path)) else {
        return Ok(None);
    };

    read_selected_markdown_file(path.clone()).map(Some)
}

fn read_selected_markdown_file(path_buf: PathBuf) -> Result<MarkdownDocument, String> {
    let canonical_path = path_buf
        .canonicalize()
        .map_err(|error| format!("无法访问所选文件：{error}"))?;

    if !is_markdown_path(&canonical_path) {
        return Err("请选择 Markdown 文件（.md、.markdown、.mdown 或 .mkd）".to_string());
    }

    let metadata =
        fs::metadata(&canonical_path).map_err(|error| format!("读取文件信息失败：{error}"))?;

    if !metadata.is_file() {
        return Err("请选择一个 Markdown 文件，而不是文件夹".to_string());
    }

    if metadata.len() > MAX_MARKDOWN_BYTES {
        return Err("文件过大：当前版本最多打开 10 MB 的 Markdown 文件".to_string());
    }

    let content =
        fs::read_to_string(&canonical_path).map_err(|error| format!("读取文件失败：{error}"))?;
    let file_name = canonical_path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("Untitled.md")
        .to_string();
    let base_dir = canonical_path
        .parent()
        .and_then(|parent| parent.to_str())
        .unwrap_or_default()
        .to_string();

    Ok(MarkdownDocument {
        path: canonical_path.to_string_lossy().to_string(),
        file_name,
        base_dir,
        content,
        is_sample: false,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .on_webview_event(|webview, event| {
            if let WebviewEvent::DragDrop(event) = event {
                match event {
                    DragDropEvent::Enter { paths, .. } => {
                        let has_markdown = paths.iter().any(|path| is_markdown_path(path));
                        let _ = webview.emit("markdown-drag-active", has_markdown);
                    }
                    DragDropEvent::Over { .. } => {}
                    DragDropEvent::Drop { paths, .. } => {
                        let _ = webview.emit("markdown-drag-active", false);
                        match read_first_markdown_file(paths) {
                            Ok(Some(document)) => {
                                let _ = webview.emit("markdown-file-opened", document);
                            }
                            Ok(None) => {
                                let _ = webview.emit(
                                    "markdown-file-error",
                                    "请拖入 .md、.markdown、.mdown 或 .mkd Markdown 文件",
                                );
                            }
                            Err(error) => {
                                let _ = webview.emit("markdown-file-error", error);
                            }
                        }
                    }
                    DragDropEvent::Leave => {
                        let _ = webview.emit("markdown-drag-active", false);
                    }
                    _ => {}
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            open_markdown_file,
            open_dropped_markdown_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running MarkdownPreview");
}

fn main() {
    run();
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_path(file_name: &str) -> PathBuf {
        let suffix = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock should be after unix epoch")
            .as_nanos();
        std::env::temp_dir().join(format!("markdown-preview-{suffix}-{file_name}"))
    }

    #[test]
    fn markdown_extension_validation_accepts_supported_extensions() {
        assert!(is_markdown_extension("md"));
        assert!(is_markdown_extension("MARKDOWN"));
        assert!(is_markdown_extension("mdown"));
        assert!(is_markdown_extension("mkd"));
        assert!(!is_markdown_extension("txt"));
    }

    #[test]
    fn read_selected_markdown_file_accepts_mkd_files() {
        let path = unique_temp_path("sample.mkd");
        let mut file = fs::File::create(&path).expect("temp file should be created");
        writeln!(file, "# Dropped document").expect("temp markdown should be written");

        let document = read_selected_markdown_file(path.clone()).expect("mkd should be accepted");

        assert!(document.file_name.ends_with("sample.mkd"));
        assert!(document.content.contains("Dropped document"));

        let _ = fs::remove_file(path);
    }

    #[test]
    fn read_selected_markdown_file_rejects_non_markdown_files() {
        let path = unique_temp_path("sample.txt");
        fs::write(&path, "not markdown").expect("temp file should be written");

        let error = read_selected_markdown_file(path.clone()).expect_err("txt should be rejected");

        assert!(error.contains("Markdown"));
        let _ = fs::remove_file(path);
    }

    #[test]
    fn read_first_markdown_file_chooses_markdown_from_multi_file_drop() {
        let text_path = unique_temp_path("first.txt");
        let md_path = unique_temp_path("second.md");
        fs::write(&text_path, "not markdown").expect("temp txt should be written");
        fs::write(&md_path, "# Picked").expect("temp markdown should be written");

        let document = read_first_markdown_file(&[text_path.clone(), md_path.clone()])
            .expect("drop processing should succeed")
            .expect("markdown document should be chosen");

        assert_eq!(
            document.file_name,
            md_path.file_name().unwrap().to_string_lossy()
        );
        assert!(document.content.contains("Picked"));

        let _ = fs::remove_file(text_path);
        let _ = fs::remove_file(md_path);
    }

    #[test]
    fn read_first_markdown_file_returns_none_when_drop_has_no_markdown() {
        let text_path = unique_temp_path("first.txt");
        fs::write(&text_path, "not markdown").expect("temp txt should be written");

        let document = read_first_markdown_file(&[text_path.clone()])
            .expect("drop processing should not fail for non-markdown-only drops");

        assert!(document.is_none());
        let _ = fs::remove_file(text_path);
    }
}
