use serde::Serialize;
use std::{process::Command, sync::Mutex, time::Instant};
use sysinfo::{Disks, Networks, System};

pub struct Monitor(Mutex<(System, Networks, Instant)>);

impl Monitor {
    pub fn new() -> Self {
        Monitor(Mutex::new((System::new(), Networks::new_with_refreshed_list(), Instant::now())))
    }
}

#[derive(Serialize)]
pub struct Gpu { load: Option<f32>, used: Option<f32>, total: Option<f32>, temp: Option<f32> }

#[derive(Serialize)]
pub struct Disk { name: String, used: u64, total: u64 }

#[derive(Serialize)]
pub struct Metrics {
    cpu: f32, ram_used: u64, ram_total: u64, uptime: u64,
    down: f64, up: f64, disks: Vec<Disk>, gpu: Option<Gpu>,
}

fn gpu() -> Option<Gpu> {
    let mut cmd = Command::new("nvidia-smi");
    cmd.args([
        "--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu",
        "--format=csv,noheader,nounits",
    ]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let out = cmd.output().ok().filter(|o| o.status.success())?;
    let text = String::from_utf8_lossy(&out.stdout);
    let v: Vec<Option<f32>> = text.lines().next()?.split(',').map(|s| s.trim().parse().ok()).collect();
    match v[..] {
        [load, used, total, temp] => Some(Gpu { load, used, total, temp }),
        _ => None,
    }
}

#[tauri::command]
pub async fn get_metrics(monitor: tauri::State<'_, Monitor>) -> Result<Metrics, String> {
    let gpu = gpu();
    let mut guard = monitor.0.lock().map_err(|e| e.to_string())?;
    let (sys, net, last) = &mut *guard;
    sys.refresh_cpu_usage();
    sys.refresh_memory();
    net.refresh(true);
    let secs = last.elapsed().as_secs_f64().max(0.1);
    *last = Instant::now();
    let (rx, tx) = net.iter().fold((0, 0), |a, (_, n)| (a.0 + n.received(), a.1 + n.transmitted()));
    Ok(Metrics {
        cpu: sys.global_cpu_usage(),
        ram_used: sys.used_memory(),
        ram_total: sys.total_memory(),
        uptime: System::uptime(),
        down: rx as f64 / secs,
        up: tx as f64 / secs,
        disks: Disks::new_with_refreshed_list().iter().map(|d| Disk {
            name: d.mount_point().display().to_string(),
            used: d.total_space().saturating_sub(d.available_space()),
            total: d.total_space(),
        }).collect(),
        gpu,
    })
}
