use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize)]
pub struct Project {
    pub name: String,
    pub category: String,
    #[serde(default)]
    pub cwd: String,
    pub command: String,
    #[serde(default)]
    pub args: Vec<String>,
}

const STARTER: &str = r#"[
  {
    "name": "STELLA",
    "category": "Projects",
    "command": "C:/path/to/STELLA/src-tauri/target/release/stella.exe"
  }
]
"#;

#[derive(Serialize)]
pub struct Config { path: String, projects: Vec<Project>, error: Option<String> }

fn path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("projects.json"))
}

pub fn load(app: &AppHandle) -> Result<Vec<Project>, String> {
    let file = path(app)?;
    if !file.exists() {
        fs::create_dir_all(file.parent().ok_or("No parent folder")?).map_err(|e| e.to_string())?;
        fs::write(&file, STARTER).map_err(|e| e.to_string())?;
    }
    let text = fs::read_to_string(&file).map_err(|e| e.to_string())?;
    serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_config(app: AppHandle) -> Result<Config, String> {
    let path = path(&app)?.display().to_string();
    Ok(match load(&app) {
        Ok(projects) => Config { path, projects, error: None },
        Err(e) => Config { path, projects: vec![], error: Some(e) },
    })
}
