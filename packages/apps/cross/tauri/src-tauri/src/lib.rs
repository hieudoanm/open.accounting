use atomicwrites::{AllowOverwrite, AtomicFile};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

const LEGACY_WORKSPACE_FILE_NAME: &str = "open-accounting-workspace.v1.json";
const REGISTRY_FILE_NAME: &str = "workspaces.json";
const WORKSPACES_DIR_NAME: &str = "workspaces";
const BACKUPS_DIR_NAME: &str = "backups";
const DEFAULT_WORKSPACE_ID: &str = "default";
const DEFAULT_WORKSPACE_NAME: &str = "Main workspace";
const MAX_WORKSPACE_BYTES: usize = 64 * 1024 * 1024;
const MAX_WORKSPACE_NAME_CHARS: usize = 80;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSnapshot {
    content: Option<String>,
    path: String,
    workspace_id: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceInfo {
    id: String,
    name: String,
    path: String,
    size_bytes: u64,
    active: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceCatalog {
    active_workspace_id: String,
    workspaces: Vec<WorkspaceInfo>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    file_name: String,
    path: String,
    size_bytes: u64,
    created_unix_ms: u64,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceEntry {
    id: String,
    name: String,
    created_unix_ms: u64,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceRegistry {
    active_workspace_id: String,
    workspaces: Vec<WorkspaceEntry>,
}

fn now_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn now_unix_nanos() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0)
}

pub fn workspace_file_path(app_data_dir: &Path, workspace_id: &str) -> PathBuf {
    app_data_dir
        .join(WORKSPACES_DIR_NAME)
        .join(format!("{workspace_id}.json"))
}

fn legacy_workspace_file_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join(LEGACY_WORKSPACE_FILE_NAME)
}

fn registry_file_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join(REGISTRY_FILE_NAME)
}

fn backups_dir_path(app_data_dir: &Path, workspace_id: &str) -> PathBuf {
    app_data_dir.join(BACKUPS_DIR_NAME).join(workspace_id)
}

fn default_registry() -> WorkspaceRegistry {
    WorkspaceRegistry {
        active_workspace_id: DEFAULT_WORKSPACE_ID.to_owned(),
        workspaces: vec![WorkspaceEntry {
            id: DEFAULT_WORKSPACE_ID.to_owned(),
            name: DEFAULT_WORKSPACE_NAME.to_owned(),
            created_unix_ms: now_unix_ms(),
        }],
    }
}

fn write_text_file_atomically(path: &Path, content: &str) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| "target path has no parent directory".to_owned())?;
    fs::create_dir_all(parent).map_err(|error| format!("create parent directory: {error}"))?;
    AtomicFile::new(path, AllowOverwrite)
        .write(|file| file.write_all(content.as_bytes()))
        .map_err(|error| format!("write file atomically: {error}"))?;
    Ok(())
}

fn save_registry(app_data_dir: &Path, registry: &WorkspaceRegistry) -> Result<(), String> {
    let serialized = serde_json::to_string_pretty(registry)
        .map_err(|error| format!("serialize workspace registry: {error}"))?;
    write_text_file_atomically(&registry_file_path(app_data_dir), &serialized)
}

/// Load the workspace registry, migrating the legacy single-file layout on
/// first use and always guaranteeing at least one workspace entry.
pub fn load_registry(app_data_dir: &Path) -> Result<WorkspaceRegistry, String> {
    let registry_path = registry_file_path(app_data_dir);
    if registry_path.exists() {
        let content = fs::read_to_string(&registry_path)
            .map_err(|error| format!("read workspace registry: {error}"))?;
        let registry: WorkspaceRegistry = serde_json::from_str(&content)
            .map_err(|error| format!("parse workspace registry: {error}"))?;
        if registry.workspaces.is_empty() {
            return Err("workspace registry contains no workspaces".to_owned());
        }
        if !registry
            .workspaces
            .iter()
            .any(|entry| entry.id == registry.active_workspace_id)
        {
            return Err("workspace registry active workspace is unknown".to_owned());
        }
        return Ok(registry);
    }

    let registry = default_registry();
    let legacy_path = legacy_workspace_file_path(app_data_dir);
    if legacy_path.exists() {
        let target = workspace_file_path(app_data_dir, DEFAULT_WORKSPACE_ID);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .map_err(|error| format!("create workspaces directory: {error}"))?;
        }
        if fs::rename(&legacy_path, &target).is_err() {
            fs::copy(&legacy_path, &target)
                .map_err(|error| format!("migrate legacy workspace file: {error}"))?;
            fs::remove_file(&legacy_path)
                .map_err(|error| format!("remove legacy workspace file: {error}"))?;
        }
    }
    save_registry(app_data_dir, &registry)?;
    Ok(registry)
}

fn registry_entry<'a>(
    registry: &'a WorkspaceRegistry,
    workspace_id: &str,
) -> Result<&'a WorkspaceEntry, String> {
    registry
        .workspaces
        .iter()
        .find(|entry| entry.id == workspace_id)
        .ok_or_else(|| format!("unknown workspace id: {workspace_id}"))
}

fn valid_workspace_id(workspace_id: &str) -> bool {
    !workspace_id.is_empty()
        && workspace_id.len() <= 64
        && workspace_id.chars().all(|character| {
            character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
        })
        && workspace_id
            .chars()
            .next()
            .is_some_and(|character| character.is_ascii_alphanumeric())
}

fn slugify_workspace_name(name: &str) -> String {
    let mut slug = String::new();
    let mut last_was_dash = true;
    for character in name.trim().chars().flat_map(char::to_lowercase) {
        if character.is_ascii_alphanumeric() {
            slug.push(character);
            last_was_dash = false;
        } else if !last_was_dash {
            slug.push('-');
            last_was_dash = true;
        }
    }
    let slug = slug.trim_matches('-').to_owned();
    if slug.is_empty() {
        "workspace".to_owned()
    } else {
        slug.chars().take(48).collect()
    }
}

fn unique_workspace_id(registry: &WorkspaceRegistry, name: &str) -> String {
    let base = slugify_workspace_name(name);
    let mut candidate = base.clone();
    let mut counter = 2;
    while registry
        .workspaces
        .iter()
        .any(|entry| entry.id == candidate)
    {
        candidate = format!("{base}-{counter}");
        counter += 1;
    }
    candidate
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
    write_text_file_atomically(path, content)
}

fn workspace_info(
    app_data_dir: &Path,
    entry: &WorkspaceEntry,
    active_workspace_id: &str,
) -> WorkspaceInfo {
    let path = workspace_file_path(app_data_dir, &entry.id);
    let size_bytes = fs::metadata(&path)
        .map(|metadata| metadata.len())
        .unwrap_or(0);
    WorkspaceInfo {
        id: entry.id.clone(),
        name: entry.name.clone(),
        path: path.display().to_string(),
        size_bytes,
        active: entry.id == active_workspace_id,
    }
}

pub fn catalog_workspace(app_data_dir: &Path) -> Result<WorkspaceCatalog, String> {
    let registry = load_registry(app_data_dir)?;
    let workspaces = registry
        .workspaces
        .iter()
        .map(|entry| workspace_info(app_data_dir, entry, &registry.active_workspace_id))
        .collect();
    Ok(WorkspaceCatalog {
        active_workspace_id: registry.active_workspace_id,
        workspaces,
    })
}

pub fn read_active_workspace(app_data_dir: &Path) -> Result<WorkspaceSnapshot, String> {
    let registry = load_registry(app_data_dir)?;
    let path = workspace_file_path(app_data_dir, &registry.active_workspace_id);
    let content = read_workspace_file(&path)?;
    Ok(WorkspaceSnapshot {
        content,
        path: path.display().to_string(),
        workspace_id: registry.active_workspace_id,
    })
}

pub fn write_workspace(
    app_data_dir: &Path,
    workspace_id: &str,
    content: &str,
) -> Result<String, String> {
    let registry = load_registry(app_data_dir)?;
    registry_entry(&registry, workspace_id)?;
    if !valid_workspace_id(workspace_id) {
        return Err(format!("invalid workspace id: {workspace_id}"));
    }
    let path = workspace_file_path(app_data_dir, workspace_id);
    write_workspace_file(&path, content)?;
    Ok(path.display().to_string())
}

pub fn create_workspace(app_data_dir: &Path, name: &str) -> Result<WorkspaceInfo, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("workspace name must not be empty".to_owned());
    }
    if trimmed.chars().count() > MAX_WORKSPACE_NAME_CHARS {
        return Err(format!(
            "workspace name must be at most {MAX_WORKSPACE_NAME_CHARS} characters"
        ));
    }
    let mut registry = load_registry(app_data_dir)?;
    let id = unique_workspace_id(&registry, trimmed);
    registry.workspaces.push(WorkspaceEntry {
        id: id.clone(),
        name: trimmed.to_owned(),
        created_unix_ms: now_unix_ms(),
    });
    save_registry(app_data_dir, &registry)?;
    let entry = registry_entry(&registry, &id)?;
    Ok(workspace_info(
        app_data_dir,
        entry,
        &registry.active_workspace_id,
    ))
}

pub fn switch_workspace(
    app_data_dir: &Path,
    workspace_id: &str,
) -> Result<WorkspaceSnapshot, String> {
    let mut registry = load_registry(app_data_dir)?;
    registry_entry(&registry, workspace_id)?;
    registry.active_workspace_id = workspace_id.to_owned();
    save_registry(app_data_dir, &registry)?;
    read_active_workspace(app_data_dir)
}

fn valid_backup_file_name(file_name: &str) -> bool {
    file_name.starts_with("backup-")
        && file_name.ends_with(".json")
        && !file_name.contains('/')
        && !file_name.contains('\\')
        && !file_name.contains("..")
}

fn backup_file_name() -> String {
    format!(
        "backup-{}-{}.json",
        now_unix_ms(),
        now_unix_nanos() % 1_000_000
    )
}

fn backup_created_unix_ms(file_name: &str) -> u64 {
    file_name
        .strip_prefix("backup-")
        .and_then(|rest| rest.split('-').next())
        .and_then(|millis| millis.parse::<u64>().ok())
        .unwrap_or(0)
}

fn backup_info(directory: &Path, file_name: &str) -> BackupInfo {
    let path = directory.join(file_name);
    let size_bytes = fs::metadata(&path)
        .map(|metadata| metadata.len())
        .unwrap_or(0);
    BackupInfo {
        file_name: file_name.to_owned(),
        path: path.display().to_string(),
        size_bytes,
        created_unix_ms: backup_created_unix_ms(file_name),
    }
}

pub fn create_workspace_backup(
    app_data_dir: &Path,
    workspace_id: &str,
) -> Result<BackupInfo, String> {
    let registry = load_registry(app_data_dir)?;
    registry_entry(&registry, workspace_id)?;
    let source = workspace_file_path(app_data_dir, workspace_id);
    let content = read_workspace_file(&source)?.ok_or_else(|| {
        "workspace has not been written yet; save it before creating a backup".to_owned()
    })?;
    let directory = backups_dir_path(app_data_dir, workspace_id);
    let file_name = backup_file_name();
    write_text_file_atomically(&directory.join(&file_name), &content)?;
    Ok(backup_info(&directory, &file_name))
}

pub fn list_workspace_backups(
    app_data_dir: &Path,
    workspace_id: &str,
) -> Result<Vec<BackupInfo>, String> {
    let registry = load_registry(app_data_dir)?;
    registry_entry(&registry, workspace_id)?;
    let directory = backups_dir_path(app_data_dir, workspace_id);
    let mut backups = Vec::new();
    match fs::read_dir(&directory) {
        Ok(entries) => {
            for entry in entries {
                let entry = entry.map_err(|error| format!("read backup directory: {error}"))?;
                let file_name = entry.file_name().to_string_lossy().to_string();
                if valid_backup_file_name(&file_name) {
                    backups.push(backup_info(&directory, &file_name));
                }
            }
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("list backup directory: {error}")),
    }
    backups.sort_by(|left, right| right.file_name.cmp(&left.file_name));
    Ok(backups)
}

pub fn restore_workspace_backup(
    app_data_dir: &Path,
    workspace_id: &str,
    file_name: &str,
) -> Result<String, String> {
    let registry = load_registry(app_data_dir)?;
    registry_entry(&registry, workspace_id)?;
    if !valid_backup_file_name(file_name) {
        return Err(format!("invalid backup file name: {file_name}"));
    }
    let backup_path = backups_dir_path(app_data_dir, workspace_id).join(file_name);
    let content = read_workspace_file(&backup_path)?
        .ok_or_else(|| format!("backup not found: {file_name}"))?;
    write_workspace_file(&workspace_file_path(app_data_dir, workspace_id), &content)?;
    Ok(content)
}

fn app_data_directory(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|error| format!("resolve app data directory: {error}"))
}

#[tauri::command]
fn workspace_load(app: tauri::AppHandle) -> Result<WorkspaceSnapshot, String> {
    read_active_workspace(&app_data_directory(&app)?)
}

#[tauri::command]
fn workspace_save(
    app: tauri::AppHandle,
    workspace_id: String,
    content: String,
) -> Result<String, String> {
    write_workspace(&app_data_directory(&app)?, &workspace_id, &content)
}

#[tauri::command]
fn workspace_catalog(app: tauri::AppHandle) -> Result<WorkspaceCatalog, String> {
    catalog_workspace(&app_data_directory(&app)?)
}

#[tauri::command]
fn workspace_create(app: tauri::AppHandle, name: String) -> Result<WorkspaceInfo, String> {
    create_workspace(&app_data_directory(&app)?, &name)
}

#[tauri::command]
fn workspace_switch(
    app: tauri::AppHandle,
    workspace_id: String,
) -> Result<WorkspaceSnapshot, String> {
    switch_workspace(&app_data_directory(&app)?, &workspace_id)
}

#[tauri::command]
fn workspace_backup_create(
    app: tauri::AppHandle,
    workspace_id: String,
) -> Result<BackupInfo, String> {
    create_workspace_backup(&app_data_directory(&app)?, &workspace_id)
}

#[tauri::command]
fn workspace_backup_list(
    app: tauri::AppHandle,
    workspace_id: String,
) -> Result<Vec<BackupInfo>, String> {
    list_workspace_backups(&app_data_directory(&app)?, &workspace_id)
}

#[tauri::command]
fn workspace_backup_restore(
    app: tauri::AppHandle,
    workspace_id: String,
    file_name: String,
) -> Result<String, String> {
    restore_workspace_backup(&app_data_directory(&app)?, &workspace_id, &file_name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            workspace_load,
            workspace_save,
            workspace_catalog,
            workspace_create,
            workspace_switch,
            workspace_backup_create,
            workspace_backup_list,
            workspace_backup_restore,
        ])
        .run(tauri::generate_context!())
        .expect("error while building the Open Accounting desktop application");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_app_data_dir(name: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|duration| duration.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!("open-accounting-{name}-{nonce}"))
    }

    fn cleanup(directory: &Path) {
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn registry_defaults_to_single_main_workspace() {
        let dir = test_app_data_dir("registry-default");
        let registry = load_registry(&dir).expect("load registry");
        assert_eq!(registry.active_workspace_id, DEFAULT_WORKSPACE_ID);
        assert_eq!(registry.workspaces.len(), 1);
        assert_eq!(registry.workspaces[0].name, DEFAULT_WORKSPACE_NAME);
        cleanup(&dir);
    }

    #[test]
    fn legacy_workspace_file_migrates_into_default_workspace() {
        let dir = test_app_data_dir("legacy-migration");
        fs::create_dir_all(&dir).expect("create app data dir");
        fs::write(dir.join(LEGACY_WORKSPACE_FILE_NAME), "{\"company\":{}}")
            .expect("write legacy workspace");
        let registry = load_registry(&dir).expect("load registry");
        assert!(!dir.join(LEGACY_WORKSPACE_FILE_NAME).exists());
        let migrated = workspace_file_path(&dir, DEFAULT_WORKSPACE_ID);
        assert_eq!(
            read_workspace_file(&migrated).expect("read migrated"),
            Some("{\"company\":{}}".to_owned())
        );
        assert_eq!(registry.active_workspace_id, DEFAULT_WORKSPACE_ID);
        cleanup(&dir);
    }

    #[test]
    fn workspace_save_load_and_switch_round_trip() {
        let dir = test_app_data_dir("save-load");
        assert_eq!(
            read_active_workspace(&dir).expect("read empty").content,
            None
        );
        write_workspace(&dir, DEFAULT_WORKSPACE_ID, "{\"company\":{}}").expect("write workspace");
        let snapshot = read_active_workspace(&dir).expect("read active");
        assert_eq!(snapshot.workspace_id, DEFAULT_WORKSPACE_ID);
        assert_eq!(snapshot.content, Some("{\"company\":{}}".to_owned()));

        let created = create_workspace(&dir, "Second Company").expect("create workspace");
        assert_eq!(created.id, "second-company");
        assert!(!created.active);
        write_workspace(&dir, &created.id, "{\"company\":{\"name\":\"Two\"}}")
            .expect("write second workspace");
        let switched = switch_workspace(&dir, &created.id).expect("switch workspace");
        assert_eq!(switched.workspace_id, created.id);
        assert!(
            switched
                .content
                .is_some_and(|content| content.contains("Two"))
        );
        assert_eq!(
            load_registry(&dir)
                .expect("reload registry")
                .active_workspace_id,
            created.id
        );
        cleanup(&dir);
    }

    #[test]
    fn workspace_create_validates_names_and_deduplicates_ids() {
        let dir = test_app_data_dir("create-validation");
        assert!(create_workspace(&dir, "   ").is_err());
        assert!(create_workspace(&dir, &"x".repeat(MAX_WORKSPACE_NAME_CHARS + 1)).is_err());
        let first = create_workspace(&dir, "Branch").expect("create first");
        let second = create_workspace(&dir, "Branch").expect("create second");
        assert_eq!(first.id, "branch");
        assert_eq!(second.id, "branch-2");
        assert!(write_workspace(&dir, "unknown-workspace", "{}").is_err());
        cleanup(&dir);
    }

    #[test]
    fn workspace_file_rejects_empty_and_oversized_content() {
        let dir = test_app_data_dir("write-validation");
        assert!(write_workspace(&dir, DEFAULT_WORKSPACE_ID, "  ").is_err());
        assert!(
            write_workspace(
                &dir,
                DEFAULT_WORKSPACE_ID,
                &"x".repeat(MAX_WORKSPACE_BYTES + 1)
            )
            .is_err()
        );
        cleanup(&dir);
    }

    #[test]
    fn backups_create_list_and_restore_round_trip() {
        let dir = test_app_data_dir("backup-round-trip");
        assert!(create_workspace_backup(&dir, DEFAULT_WORKSPACE_ID).is_err());
        write_workspace(&dir, DEFAULT_WORKSPACE_ID, "{\"version\":1}").expect("write v1");
        let first = create_workspace_backup(&dir, DEFAULT_WORKSPACE_ID).expect("backup v1");
        write_workspace(&dir, DEFAULT_WORKSPACE_ID, "{\"version\":2}").expect("write v2");
        let second = create_workspace_backup(&dir, DEFAULT_WORKSPACE_ID).expect("backup v2");
        assert_ne!(first.file_name, second.file_name);

        let backups = list_workspace_backups(&dir, DEFAULT_WORKSPACE_ID).expect("list backups");
        assert_eq!(backups.len(), 2);
        assert!(backups[0].file_name >= backups[1].file_name);
        assert!(backups.iter().all(|backup| backup.size_bytes > 0));

        write_workspace(&dir, DEFAULT_WORKSPACE_ID, "{\"version\":3}").expect("write v3");
        let restored = restore_workspace_backup(&dir, DEFAULT_WORKSPACE_ID, &first.file_name)
            .expect("restore");
        assert_eq!(restored, "{\"version\":1}");
        assert_eq!(
            read_active_workspace(&dir).expect("read restored").content,
            Some("{\"version\":1}".to_owned())
        );
        cleanup(&dir);
    }

    #[test]
    fn backup_restore_rejects_path_traversal_and_missing_files() {
        let dir = test_app_data_dir("backup-traversal");
        write_workspace(&dir, DEFAULT_WORKSPACE_ID, "{}").expect("write workspace");
        for file_name in [
            "../backup.json",
            "..\\backup.json",
            "backup-../../etc/passwd.json",
            "other-file.json",
            "backup-missing-1.json",
        ] {
            assert!(
                restore_workspace_backup(&dir, DEFAULT_WORKSPACE_ID, file_name).is_err(),
                "expected rejection for {file_name}"
            );
        }
        cleanup(&dir);
    }
}
