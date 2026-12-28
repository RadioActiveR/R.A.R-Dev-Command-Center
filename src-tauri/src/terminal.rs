use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::{collections::HashMap, io::{Read, Write}, sync::Mutex, thread};
use tauri::{AppHandle, Emitter, Manager, State};

struct Session {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    killer: Box<dyn ChildKiller + Send + Sync>,
}

#[derive(Default)]
pub struct Terminals(Mutex<HashMap<u64, Session>>);

#[derive(Serialize, Clone)]
struct Output { id: u64, data: String }

const PS_PROMPT: &str = "function prompt { '[' + (Get-Date -Format HH:mm:ss) + '] PS ' + $PWD.Path + '> ' }";

fn size(cols: u16, rows: u16) -> PtySize {
    PtySize { cols: cols.max(2), rows: rows.max(1), pixel_width: 0, pixel_height: 0 }
}

fn text<E: std::fmt::Display>(e: E) -> String {
    format!("Terminal: {e}")
}

#[tauri::command]
pub fn term_open(app: AppHandle, state: State<Terminals>, id: u64, cwd: String, shell: String,
    time: bool, cols: u16, rows: u16) -> Result<(), String> {
    let dir = if cwd.is_empty() { std::env::var("USERPROFILE").unwrap_or_else(|_| ".".into()) } else { cwd };
    if !std::path::Path::new(&dir).is_dir() {
        return Err(format!("Folder not found: {dir}"));
    }
    let powershell = shell == "powershell";
    let mut cmd = CommandBuilder::new(if powershell { "powershell.exe" } else { "cmd.exe" });
    cmd.cwd(dir);
    if powershell {
        cmd.arg("-NoLogo");
        if time {
            cmd.args(["-NoExit", "-Command", PS_PROMPT]);
        }
    } else if time {
        // $H is a backspace: three of them trim the hundredths from $T.
        cmd.env("PROMPT", "[$T$H$H$H] $P$G");
    }
    let pair = native_pty_system().openpty(size(cols, rows)).map_err(text)?;
    let mut child = pair.slave.spawn_command(cmd).map_err(text)?;
    drop(pair.slave);
    let mut reader = pair.master.try_clone_reader().map_err(text)?;
    let writer = pair.master.take_writer().map_err(text)?;
    state.0.lock().map_err(text)?
        .insert(id, Session { master: pair.master, writer, killer: child.clone_killer() });

    let output = app.clone();
    thread::spawn(move || {
        let mut buffer = [0; 4096];
        let mut pending = Vec::new();
        while let Ok(n @ 1..) = reader.read(&mut buffer) {
            pending.extend_from_slice(&buffer[..n]);
            // Hold back a character that is only half received.
            let end = match std::str::from_utf8(&pending) {
                Err(e) if e.error_len().is_none() => e.valid_up_to(),
                _ => pending.len(),
            };
            let rest = pending.split_off(end);
            let _ = output.emit("term", Output { id, data: String::from_utf8_lossy(&pending).into_owned() });
            pending = rest;
        }
    });
    thread::spawn(move || {
        let _ = child.wait();
        if let Ok(mut map) = app.state::<Terminals>().0.lock() {
            map.remove(&id);
        }
        let _ = app.emit("term-exit", id);
    });
    Ok(())
}

#[tauri::command]
pub fn term_write(state: State<Terminals>, id: u64, data: String) -> Result<(), String> {
    if let Some(s) = state.0.lock().map_err(text)?.get_mut(&id) {
        s.writer.write_all(data.as_bytes()).map_err(text)?;
        s.writer.flush().map_err(text)?;
    }
    Ok(())
}

#[tauri::command]
pub fn term_resize(state: State<Terminals>, id: u64, cols: u16, rows: u16) -> Result<(), String> {
    if let Some(s) = state.0.lock().map_err(text)?.get(&id) {
        s.master.resize(size(cols, rows)).map_err(text)?;
    }
    Ok(())
}

#[tauri::command]
pub fn term_close(state: State<Terminals>, id: u64) -> Result<(), String> {
    let session = state.0.lock().map_err(text)?.remove(&id);
    if let Some(mut s) = session {
        let _ = s.killer.kill();
    }
    Ok(())
}
