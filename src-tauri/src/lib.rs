mod metrics;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(metrics::Monitor::new())
        .invoke_handler(tauri::generate_handler![metrics::get_metrics])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
