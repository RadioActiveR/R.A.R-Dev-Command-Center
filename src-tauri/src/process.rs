use crate::projects;
use serde::Serialize;
use std::{
    collections::HashMap,
    io::{BufRead, BufReader, Read},
    process::{Child, Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter, Manager, State};

struct Running { child: Child, since: Instant, stopping: bool }

#[derive(Default)]
pub struct Processes(Mutex<HashMap<String, Running>>);

#[derive(Serialize, Clone)]
struct Line { name: String, line: String }

#[derive(Serialize)]
pub struct Status { name: String, seconds: u64, stopping: bool }

fn log(app: &AppHandle, name: &str, line: String) {
    let _ = app.emit("log", Line { name: name.into(), line });
}

fn hidden(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

fn pipe(app: AppHandle, name: String, source: impl Read + Send + 'static) {
    thread::spawn(move || {
        let mut reader = BufReader::new(source);
        let mut bytes = Vec::new();
        // Read bytes, not strings, so non-UTF-8 output doesn't end the log.
        while matches!(reader.read_until(b'\n', &mut bytes), Ok(n) if n > 0) {
            log(&app, &name, String::from_utf8_lossy(&bytes).trim_end().to_string());
            bytes.clear();
        }
    });
}

#[tauri::command]
pub fn start_project(app: AppHandle, state: State<Processes>, name: String) -> Result<(), String> {
    let p = projects::load(&app)?.into_iter().find(|p| p.name == name)
        .ok_or("Not found in projects.json")?;
    let mut map = state.0.lock().map_err(|e| e.to_string())?;
    if let Some(r) = map.get_mut(&name) {
        if matches!(r.child.try_wait(), Ok(None)) {
            return Err(format!("{name} is already running"));
        }
    }
    let mut cmd = hidden(&p.command);
    cmd.args(&p.args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    if !p.cwd.is_empty() {
        cmd.current_dir(&p.cwd);
    }
    let mut child = cmd.spawn().map_err(|e| format!("Couldn’t start {name}: {e}"))?;
    if let Some(out) = child.stdout.take() { pipe(app.clone(), name.clone(), out); }
    if let Some(err) = child.stderr.take() { pipe(app.clone(), name.clone(), err); }
    log(&app, &name, "[RDCC] Started".into());
    map.insert(name, Running { child, since: Instant::now(), stopping: false });
    Ok(())
}

fn taskkill(pid: u32, force: bool) -> Result<(), String> {
    let mut cmd = hidden("taskkill");
    cmd.args(["/PID", &pid.to_string(), "/T"]);
    if force { cmd.arg("/F"); }
    cmd.output().map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn stop_project(app: AppHandle, state: State<Processes>, name: String) -> Result<(), String> {
    let pid = {
        let mut map = state.0.lock().map_err(|e| e.to_string())?;
        let r = map.get_mut(&name).ok_or("Not running")?;
        r.stopping = true;
        r.child.id()
    };
    thread::spawn(move || {
        // Ask the window to close first, then force it after 8 seconds.
        if let Err(e) = taskkill(pid, false) { log(&app, &name, format!("[RDCC] {e}")); }
        for _ in 0..16 {
            thread::sleep(Duration::from_millis(500));
            let state = app.state::<Processes>();
            let Ok(mut map) = state.0.lock() else { return };
            match map.get_mut(&name) {
                Some(r) if r.child.id() == pid => {
                    if !matches!(r.child.try_wait(), Ok(None)) { return; }
                }
                _ => return,
            }
        }
        log(&app, &name, "[RDCC] Didn’t close, forcing it".into());
        if let Err(e) = taskkill(pid, true) { log(&app, &name, format!("[RDCC] {e}")); }
    });
    Ok(())
}

#[tauri::command]
pub fn get_statuses(app: AppHandle, state: State<Processes>) -> Result<Vec<Status>, String> {
    let mut map = state.0.lock().map_err(|e| e.to_string())?;
    map.retain(|name, r| match r.child.try_wait() {
        Ok(Some(code)) => {
            log(&app, name, format!("[RDCC] Exited ({code})"));
            false
        }
        _ => true,
    });
    Ok(map.iter().map(|(name, r)| Status {
        name: name.clone(), seconds: r.since.elapsed().as_secs(), stopping: r.stopping,
    }).collect())
}
