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
    #[serde(default)]
    pub favorite: bool,
    #[serde(default)]
    pub git: bool,
    #[serde(default)]
    pub repo: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub specs: String,
    #[serde(default)]
    pub ports: Vec<u16>,
    #[serde(default)]
    pub fav_order: u32,
    #[serde(default)]
    pub hide_start: bool,
    #[serde(default)]
    pub hide_logs: bool,
    #[serde(default)]
    pub hide_remove: bool,
    #[serde(default)]
    pub hide_status: bool,
    #[serde(default)]
    pub hide_info: bool,
    #[serde(default)]
    pub hide_folder: bool,
    #[serde(default)]
    pub hide_code: bool,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub hide_terminal: bool,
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

#[tauri::command]
pub fn save_projects(app: AppHandle, projects: Vec<Project>) -> Result<(), String> {
    let mut names = std::collections::HashSet::new();
    for p in &projects {
        if p.name.trim().is_empty() || p.command.trim().is_empty() {
            return Err("Every project needs a name and something to run".into());
        }
        if !names.insert(&p.name) {
            return Err(format!("There is already a project named {}", p.name));
        }
    }
    let text = serde_json::to_string_pretty(&projects).map_err(|e| e.to_string())?;
    fs::write(path(&app)?, text).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_scripts(folder: String) -> Result<Vec<String>, String> {
    let text = fs::read_to_string(PathBuf::from(folder).join("package.json"))
        .map_err(|e| format!("Couldn’t read package.json: {e}"))?;
    let json: serde_json::Value = serde_json::from_str(text.trim_start_matches('\u{feff}'))
        .map_err(|e| e.to_string())?;
    Ok(json["scripts"].as_object().map(|s| s.keys().cloned().collect()).unwrap_or_default())
}
