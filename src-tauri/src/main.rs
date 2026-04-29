use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::UNIX_EPOCH,
};
use tauri::{DragDropEvent, Emitter, Manager, RunEvent, Url, WebviewEvent};
use tauri_plugin_dialog::DialogExt;

const MAX_MARKDOWN_BYTES: u64 = 10 * 1024 * 1024;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct MarkdownDocument {
    path: String,
    file_name: String,
    base_dir: String,
    content: String,
    modified_at_ms: Option<u64>,
    is_sample: bool,
}

#[derive(Default)]
struct PendingOpenedDocument(Mutex<Option<MarkdownDocument>>);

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

#[tauri::command]
async fn open_recent_markdown_file(path: String) -> Result<MarkdownDocument, String> {
    read_selected_markdown_file(PathBuf::from(path))
}

#[tauri::command]
async fn refresh_markdown_file(
    path: String,
    known_modified_at_ms: Option<u64>,
) -> Result<Option<MarkdownDocument>, String> {
    let canonical_path = PathBuf::from(path)
        .canonicalize()
        .map_err(|error| format!("无法访问当前文件：{error}"))?;
    let metadata = validated_markdown_metadata(&canonical_path)?;
    let modified_at_ms = metadata_modified_at_ms(&metadata);

    if modified_at_ms.is_some() && modified_at_ms == known_modified_at_ms {
        return Ok(None);
    }

    read_selected_markdown_file(canonical_path).map(Some)
}

#[tauri::command]
async fn save_markdown_file(path: String, content: String) -> Result<MarkdownDocument, String> {
    write_markdown_file(PathBuf::from(path), content)
}

#[tauri::command]
async fn save_markdown_file_as(
    app: tauri::AppHandle,
    content: String,
) -> Result<MarkdownDocument, String> {
    let selected = app
        .dialog()
        .file()
        .set_title("保存 Markdown")
        .add_filter("Markdown", &["md", "markdown", "mdown", "mkd"])
        .set_file_name("Untitled.md")
        .blocking_save_file();

    let Some(selected) = selected else {
        return Err("已取消保存".to_string());
    };

    let path_buf = selected
        .into_path()
        .map_err(|_| "无法解析保存文件路径".to_string())?;

    write_new_markdown_file(path_buf, content)
}

#[tauri::command]
fn take_pending_opened_markdown_file(
    pending: tauri::State<'_, PendingOpenedDocument>,
) -> Result<Option<MarkdownDocument>, String> {
    let mut document = pending
        .0
        .lock()
        .map_err(|_| "无法读取待打开文件状态".to_string())?;

    Ok(document.take())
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

fn first_file_url_path(urls: &[Url]) -> Option<PathBuf> {
    urls.iter()
        .filter(|url| url.scheme() == "file")
        .filter_map(|url| url.to_file_path().ok())
        .find(|path| is_markdown_path(path))
}

fn read_first_opened_markdown_url(urls: &[Url]) -> Result<Option<MarkdownDocument>, String> {
    let Some(path) = first_file_url_path(urls) else {
        return Ok(None);
    };

    read_selected_markdown_file(path).map(Some)
}

fn store_pending_document(
    app: &tauri::AppHandle,
    document: MarkdownDocument,
) -> Result<(), String> {
    let pending = app.state::<PendingOpenedDocument>();
    let mut pending_document = pending
        .0
        .lock()
        .map_err(|_| "无法保存待打开文件状态".to_string())?;
    *pending_document = Some(document.clone());
    drop(pending_document);

    let _ = app.emit("markdown-file-opened", document);
    Ok(())
}

fn handle_opened_urls(app: &tauri::AppHandle, urls: &[Url]) {
    match read_first_opened_markdown_url(urls) {
        Ok(Some(document)) => {
            if let Err(error) = store_pending_document(app, document) {
                let _ = app.emit("markdown-file-error", error);
            }
        }
        Ok(None) => {
            let _ = app.emit(
                "markdown-file-error",
                "请用 MarkdownPreview 打开 .md、.markdown、.mdown 或 .mkd 文件",
            );
        }
        Err(error) => {
            let _ = app.emit("markdown-file-error", error);
        }
    }
}

fn metadata_modified_at_ms(metadata: &fs::Metadata) -> Option<u64> {
    metadata
        .modified()
        .ok()
        .and_then(|modified| modified.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis().min(u128::from(u64::MAX)) as u64)
}

fn validated_markdown_metadata(canonical_path: &Path) -> Result<fs::Metadata, String> {
    if !is_markdown_path(canonical_path) {
        return Err("请选择 Markdown 文件（.md、.markdown、.mdown 或 .mkd）".to_string());
    }

    let metadata =
        fs::metadata(canonical_path).map_err(|error| format!("读取文件信息失败：{error}"))?;

    if !metadata.is_file() {
        return Err("请选择一个 Markdown 文件，而不是文件夹".to_string());
    }

    if metadata.len() > MAX_MARKDOWN_BYTES {
        return Err("文件过大：当前版本最多打开 10 MB 的 Markdown 文件".to_string());
    }

    Ok(metadata)
}

fn read_selected_markdown_file(path_buf: PathBuf) -> Result<MarkdownDocument, String> {
    let canonical_path = path_buf
        .canonicalize()
        .map_err(|error| format!("无法访问所选文件：{error}"))?;

    let metadata = validated_markdown_metadata(&canonical_path)?;
    let modified_at_ms = metadata_modified_at_ms(&metadata);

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
        modified_at_ms,
        is_sample: false,
    })
}

fn write_markdown_file(path_buf: PathBuf, content: String) -> Result<MarkdownDocument, String> {
    if content.len() as u64 > MAX_MARKDOWN_BYTES {
        return Err("文件过大：当前版本最多保存 10 MB 的 Markdown 文件".to_string());
    }

    let canonical_path = path_buf
        .canonicalize()
        .map_err(|error| format!("无法访问当前文件：{error}"))?;
    validated_markdown_metadata(&canonical_path)?;
    fs::write(&canonical_path, content).map_err(|error| format!("保存文件失败：{error}"))?;
    read_selected_markdown_file(canonical_path)
}

fn normalized_new_markdown_path(mut path_buf: PathBuf) -> Result<PathBuf, String> {
    if path_buf.extension().is_none() {
        path_buf.set_extension("md");
    }

    if !is_markdown_path(&path_buf) {
        return Err("请选择 Markdown 文件（.md、.markdown、.mdown 或 .mkd）".to_string());
    }

    let file_name = path_buf
        .file_name()
        .ok_or_else(|| "无法解析保存文件名".to_string())?;
    let parent = path_buf
        .parent()
        .ok_or_else(|| "无法解析保存目录".to_string())?;
    let canonical_parent = parent
        .canonicalize()
        .map_err(|error| format!("无法访问保存目录：{error}"))?;

    if !canonical_parent.is_dir() {
        return Err("请选择一个有效的保存目录".to_string());
    }

    let candidate_path = canonical_parent.join(file_name);
    if fs::symlink_metadata(&candidate_path)
        .map(|metadata| metadata.file_type().is_symlink())
        .unwrap_or(false)
    {
        return Err("保存目标不能是符号链接".to_string());
    }

    Ok(candidate_path)
}

fn write_new_markdown_file(path_buf: PathBuf, content: String) -> Result<MarkdownDocument, String> {
    if content.len() as u64 > MAX_MARKDOWN_BYTES {
        return Err("文件过大：当前版本最多保存 10 MB 的 Markdown 文件".to_string());
    }

    let canonical_path = normalized_new_markdown_path(path_buf)?;
    if let Ok(metadata) = fs::metadata(&canonical_path) {
        if !metadata.is_file() {
            return Err("请选择一个 Markdown 文件，而不是文件夹".to_string());
        }
    }

    fs::write(&canonical_path, content).map_err(|error| format!("保存文件失败：{error}"))?;
    read_selected_markdown_file(canonical_path)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(PendingOpenedDocument::default())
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
            open_dropped_markdown_file,
            open_recent_markdown_file,
            refresh_markdown_file,
            save_markdown_file,
            save_markdown_file_as,
            take_pending_opened_markdown_file
        ])
        .build(tauri::generate_context!())
        .expect("error while building MarkdownPreview");

    app.run(|app, event| {
        if let RunEvent::Opened { urls } = event {
            handle_opened_urls(app, &urls);
        }
    });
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

    #[test]
    fn opened_url_reader_chooses_supported_markdown_file_url() {
        let text_path = unique_temp_path("first.txt");
        let md_path = unique_temp_path("opened.md");
        fs::write(&text_path, "not markdown").expect("temp txt should be written");
        fs::write(&md_path, "# Opened from Finder").expect("temp markdown should be written");
        let urls = vec![
            Url::from_file_path(&text_path).expect("txt file URL should be created"),
            Url::from_file_path(&md_path).expect("md file URL should be created"),
        ];

        let document = read_first_opened_markdown_url(&urls)
            .expect("opened URL should be processed")
            .expect("markdown URL should be chosen");

        assert_eq!(
            document.file_name,
            md_path.file_name().unwrap().to_string_lossy()
        );
        assert!(document.content.contains("Opened from Finder"));

        let _ = fs::remove_file(text_path);
        let _ = fs::remove_file(md_path);
    }

    #[test]
    fn opened_url_reader_ignores_non_file_urls() {
        let urls = vec![Url::parse("https://example.com/readme.md").expect("URL should parse")];

        let document =
            read_first_opened_markdown_url(&urls).expect("non-file URL should not be an error");

        assert!(document.is_none());
    }

    #[test]
    fn write_markdown_file_updates_existing_markdown_document() {
        let path = unique_temp_path("editable.md");
        fs::write(&path, "# Before").expect("temp markdown should be written");

        let document = write_markdown_file(path.clone(), "# After\n\nSaved.".to_string())
            .expect("markdown file should be saved");

        assert!(document.content.contains("Saved."));
        assert_eq!(
            fs::read_to_string(&path).expect("file should be readable"),
            "# After\n\nSaved."
        );
        let _ = fs::remove_file(path);
    }

    #[test]
    fn write_new_markdown_file_creates_new_md_document() {
        let path = unique_temp_path("created.md");

        let document =
            write_new_markdown_file(path.clone(), "# Created\n\nBlank start.".to_string())
                .expect("new markdown file should be saved");

        assert_eq!(
            document.file_name,
            path.file_name().unwrap().to_string_lossy()
        );
        assert!(document.content.contains("Blank start."));
        assert_eq!(
            fs::read_to_string(&path).expect("created markdown should be readable"),
            "# Created\n\nBlank start."
        );
        let _ = fs::remove_file(path);
    }

    #[test]
    fn write_new_markdown_file_adds_md_extension_when_missing() {
        let path_without_extension = unique_temp_path("created-without-extension");
        let saved_path = path_without_extension.with_extension("md");

        let document =
            write_new_markdown_file(path_without_extension.clone(), "# Created".to_string())
                .expect("new markdown file should default to md extension");

        assert_eq!(
            document.file_name,
            saved_path.file_name().unwrap().to_string_lossy()
        );
        assert!(saved_path.exists());
        let _ = fs::remove_file(saved_path);
    }

    #[test]
    fn write_new_markdown_file_rejects_symlink_before_writing() {
        let target_path = unique_temp_path("target.txt");
        let symlink_path = unique_temp_path("link.md");
        fs::write(&target_path, "keep me").expect("target file should be written");
        std::os::unix::fs::symlink(&target_path, &symlink_path).expect("symlink should be created");

        let error = write_new_markdown_file(symlink_path.clone(), "# Overwrite".to_string())
            .expect_err("save-as should reject symlinks before writing");

        assert!(error.contains("符号链接") || error.contains("symlink"));
        assert_eq!(
            fs::read_to_string(&target_path).expect("target should remain readable"),
            "keep me"
        );
        let _ = fs::remove_file(symlink_path);
        let _ = fs::remove_file(target_path);
    }
}
