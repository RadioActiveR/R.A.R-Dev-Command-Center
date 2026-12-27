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
use sysinfo::{Pid, ProcessesToUpdate, System};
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

pub(crate) fn hidden(program: &str) -> Command {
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

// A virtual environment beside the script (or one folder up) wins over the system Python.
fn find_python(cwd: &str) -> String {
    std::path::Path::new(cwd).ancestors().take(2)
        .flat_map(|dir| [".venv", "venv"].map(|name| dir.join(name).join("Scripts").join("python.exe")))
        .find(|path| path.is_file())
        .map_or("python".into(), |path| path.display().to_string())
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
    let python = p.command == "python";
    let program = if python { find_python(&p.cwd) } else { p.command.clone() };
    let mut cmd = hidden(&program);
    if python {
        // Show prints as they happen instead of when the script ends.
        cmd.env("PYTHONUNBUFFERED", "1").env("PYTHONIOENCODING", "utf-8");
    }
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

type Member = (Pid, u64, String); // id, start time, file name

// Everything launched under the project, found before anything exits
fn tree(sys: &System, root: u32) -> Vec<Member> {
    let member = |id: Pid, p: &sysinfo::Process| (id, p.start_time(), p.name().to_string_lossy().to_lowercase());
    let root = Pid::from_u32(root);
    let mut found: Vec<Member> = sys.process(root).map(|p| member(root, p)).into_iter().collect();
    let mut i = 0;
    while i < found.len() {
        let (parent, since, _) = found[i].clone();
        for (id, p) in sys.processes() {
            // The start time check guards against reused process ids.
            if p.parent() == Some(parent) && p.start_time() >= since && !found.iter().any(|m| m.0 == *id) {
                found.push(member(*id, p));
            }
        }
        i += 1;
    }
    found
}

fn alive(sys: &System, m: &Member) -> bool {
    sys.process(m.0).is_some_and(|p| p.start_time() == m.1)
}

// Without force this asks a window to close, and returns whether it could ask.
fn taskkill(pid: Pid, force: bool) -> bool {
    let mut cmd = hidden("taskkill");
    cmd.args(["/PID", &pid.as_u32().to_string()]);
    if force { cmd.arg("/F"); }
    cmd.output().is_ok_and(|o| o.status.success())
}

fn shut_down(app: &AppHandle, name: &str, root: u32) {
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let members = tree(&sys, root);
    let asked: Vec<&Member> = members.iter()
        .filter(|m| m.2 != "msedgewebview2.exe" && m.2 != "conhost.exe")
        .filter(|m| taskkill(m.0, false))
        .collect();
    // Give the windows up to 15 seconds to clean up and exit.
    for _ in 0..30 {
        sys.refresh_processes(ProcessesToUpdate::All, true);
        if !asked.iter().any(|m| alive(&sys, m)) { break; }
        thread::sleep(Duration::from_millis(500));
    }
    for m in asked.iter().filter(|m| alive(&sys, m)) {
        log(app, name, format!("[RDCC] {} didn’t close in time, forcing it", m.2));
    }
    // Let launchers such as npm finish on their own before clearing leftovers.
    thread::sleep(Duration::from_secs(2));
    sys.refresh_processes(ProcessesToUpdate::All, true);
    for m in members.iter().filter(|m| alive(&sys, m)) {
        taskkill(m.0, true);
    }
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
        shut_down(&app, &name, pid);
        thread::sleep(Duration::from_millis(500));
        let state = app.state::<Processes>();
        let Ok(mut map) = state.0.lock() else { return };
        if let Some(r) = map.get_mut(&name) {
            if matches!(r.child.try_wait(), Ok(None)) {
                r.stopping = false;
                log(&app, &name, "[RDCC] Couldn’t stop it".into());
            } else {
                map.remove(&name);
                log(&app, &name, "[RDCC] Stopped".into());
            }
        }
    });
    Ok(())
}

#[tauri::command]
pub fn get_statuses(app: AppHandle, state: State<Processes>) -> Result<Vec<Status>, String> {
    let mut map = state.0.lock().map_err(|e| e.to_string())?;
    map.retain(|name, r| r.stopping || match r.child.try_wait() {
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

#[derive(Serialize)]
pub struct Scan { running: Vec<Ports>, busy: Vec<u16> }

#[derive(Serialize)]
pub struct Ports { name: String, ports: Vec<u16> }

// Listening TCP ports of each running project and everything it launched
#[tauri::command]
pub async fn get_ports(state: State<'_, Processes>) -> Result<Scan, String> {
    let roots: Vec<(String, u32)> = state.0.lock().map_err(|e| e.to_string())?
        .iter().map(|(name, r)| (name.clone(), r.child.id())).collect();
    let out = hidden("netstat").arg("-ano").output().map_err(|e| format!("netstat: {e}"))?;
    let text = String::from_utf8_lossy(&out.stdout);
    // A listening socket has no remote end. This holds in any Windows language.
    let listening: Vec<(u16, u32)> = text.lines().filter_map(|line| {
        match line.split_whitespace().collect::<Vec<_>>()[..] {
            ["TCP", local, "0.0.0.0:0" | "[::]:0", _, pid] =>
                Some((local.rsplit(':').next()?.parse().ok()?, pid.parse().ok()?)),
            _ => None,
        }
    }).collect();
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let running = roots.into_iter().map(|(name, root)| {
        let pids: Vec<u32> = tree(&sys, root).iter().map(|m| m.0.as_u32()).collect();
        let mut ports: Vec<u16> = listening.iter().filter(|l| pids.contains(&l.1)).map(|l| l.0).collect();
        ports.sort_unstable();
        ports.dedup();
        Ports { name, ports }
    }).collect();
    Ok(Scan { running, busy: listening.iter().map(|l| l.0).collect() })
}
