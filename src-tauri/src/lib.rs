mod git;
mod icons;
mod metrics;
mod process;
mod projects;
mod specs;
mod terminal;
mod tools;

use tauri::Manager;

#[tauri::command]
fn toggle_fullscreen(window: tauri::WebviewWindow) -> tauri::Result<()> {
    window.set_fullscreen(!window.is_fullscreen()?)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let version = app.package_info().version.to_string();
            if let Some(window) = app.get_webview_window("main") {
                window.set_title(&format!("Rad's Dev Command Center - v{version}"))?;
                window.maximize()?;
            }
            Ok(())
        })
        .manage(metrics::Monitor::new())
        .manage(metrics::Tasks::default())
        .manage(process::Processes::default())
        .manage(terminal::Terminals::default())
        .invoke_handler(tauri::generate_handler![
            metrics::get_metrics,
            specs::get_specs,
            metrics::get_tasks,
            projects::get_config,
            process::start_project,
            process::stop_project,
            process::get_statuses,
            tools::open_folder,
            tools::open_code,
            tools::quit,
            process::get_ports,
            git::git_info,
            icons::project_icon,
            terminal::term_open,
            terminal::term_write,
            terminal::term_resize,
            terminal::term_close,
            git::git_set_remote,
            git::git_push,
            projects::save_projects,
            projects::read_scripts,
            toggle_fullscreen
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
