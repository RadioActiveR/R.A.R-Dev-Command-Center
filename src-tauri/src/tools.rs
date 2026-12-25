use crate::process::hidden;
use std::path::Path;

fn folder(path: &str) -> Result<String, String> {
    if !Path::new(path).is_dir() {
        return Err(format!("Folder not found: {path}"));
    }
    Ok(path.replace('/', "\\"))
}

#[tauri::command]
pub fn open_folder(path: String) -> Result<(), String> {
    hidden("explorer").arg(folder(&path)?).spawn().map(|_| ())
        .map_err(|e| format!("Couldn’t open the folder: {e}"))
}

#[tauri::command]
pub fn open_code(path: String) -> Result<(), String> {
    hidden("code.cmd").arg(folder(&path)?).spawn().map(|_| ())
        .map_err(|e| format!("Couldn’t open VS Code: {e}"))
}

#[tauri::command]
pub fn quit(app: tauri::AppHandle) {
    app.exit(0);
}
