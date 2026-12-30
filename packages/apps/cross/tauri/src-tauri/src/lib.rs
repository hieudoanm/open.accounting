use atomicwrites::{AllowOverwrite, AtomicFile};
use serde::Serialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::Manager;

const WORKSPACE_FILE_NAME: &str = "open-accounting-workspace.v1.json";
const MAX_WORKSPACE_BYTES: usize = 64 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSnapshot {
    content: Option<String>,
    path: String,
}

pub fn workspace_file_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join(WORKSPACE_FILE_NAME)
}

pub fn read_workspace_file(path: &Path) -> Result<Option<String>, String> {
    match fs::read_to_string(path) {
        Ok(content) => Ok(Some(content)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("read native workspace file: {error}")),
    }
}

pub fn write_workspace_file(path: &Path, content: &str) -> Result<(), String> {
    if content.trim().is_empty() {
        return Err("refusing to write an empty workspace".to_owned());
    }
    if content.len() > MAX_WORKSPACE_BYTES {
        return Err("workspace export exceeds the 64 MiB native persistence limit".to_owned());
    }
    let parent = path
        .parent()
        .ok_or_else(|| "native workspace path has no parent directory".to_owned())?;
    fs::create_dir_all(parent).map_err(|error| format!("create app data directory: {error}"))?;
    AtomicFile::new(path, AllowOverwrite)
        .write(|file| file.write_all(content.as_bytes()))
        .map_err(|error| format!("write native workspace atomically: {error}"))?;
    Ok(())
}

pub fn clear_workspace_file(path: &Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("clear native workspace file: {error}")),
    }
}

fn native_workspace_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let directory = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("resolve app data directory: {error}"))?;
    Ok(workspace_file_path(&directory))
}

#[tauri::command]
fn workspace_load(app: tauri::AppHandle) -> Result<WorkspaceSnapshot, String> {
    let path = native_workspace_path(&app)?;
    let content = read_workspace_file(&path)?;
    Ok(WorkspaceSnapshot {
        content,
        path: path.display().to_string(),
    })
}

#[tauri::command]
fn workspace_save(app: tauri::AppHandle, content: String) -> Result<String, String> {
    let path = native_workspace_path(&app)?;
    write_workspace_file(&path, &content)?;
    Ok(path.display().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![workspace_load, workspace_save])
        .run(tauri::generate_context!())
        .expect("error while building the Open Accounting desktop application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn test_path(name: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|duration| duration.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir()
            .join(format!("open-accounting-{name}-{nonce}"))
            .join(WORKSPACE_FILE_NAME)
    }

    #[test]
    fn workspace_file_round_trips_and_clears() {
        let path = test_path("round-trip");
        assert_eq!(read_workspace_file(&path).expect("missing file"), None);
        write_workspace_file(&path, "{\"company\":{}}").expect("write workspace");
        assert_eq!(
            read_workspace_file(&path).expect("read workspace"),
            Some("{\"company\":{}}".to_owned())
        );
        write_workspace_file(&path, "{\"company\":{\"name\":\"Replacement\"}}")
            .expect("replace workspace");
        assert!(
            read_workspace_file(&path)
                .expect("read replacement")
                .is_some_and(|content| content.contains("Replacement"))
        );
        clear_workspace_file(&path).expect("clear workspace");
        assert_eq!(read_workspace_file(&path).expect("cleared file"), None);
        if let Some(parent) = path.parent() {
            let _ = fs::remove_dir_all(parent);
        }
    }

    #[test]
    fn workspace_file_rejects_empty_and_oversized_content() {
        let path = test_path("validation");
        assert!(write_workspace_file(&path, "  ").is_err());
        assert!(write_workspace_file(&path, &"x".repeat(MAX_WORKSPACE_BYTES + 1)).is_err());
        if let Some(parent) = path.parent() {
            let _ = fs::remove_dir_all(parent);
        }
    }
}
