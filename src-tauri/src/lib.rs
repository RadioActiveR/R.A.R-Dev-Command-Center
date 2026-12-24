mod metrics;
mod process;
mod projects;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(metrics::Monitor::new())
        .manage(process::Processes::default())
        .invoke_handler(tauri::generate_handler![
            metrics::get_metrics,
            projects::get_config,
            process::start_project,
            process::stop_project,
            process::get_statuses
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
