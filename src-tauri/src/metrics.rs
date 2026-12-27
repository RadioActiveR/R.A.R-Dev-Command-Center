use serde::Serialize;
use std::{process::Command, sync::Mutex, time::Instant};
use sysinfo::{CpuRefreshKind, Disks, Networks, ProcessRefreshKind, ProcessesToUpdate, System};

pub struct Monitor(Mutex<(System, Networks, Instant)>);

impl Monitor {
    pub fn new() -> Self {
        Monitor(Mutex::new((System::new(), Networks::new_with_refreshed_list(), Instant::now())))
    }
}

#[derive(Serialize)]
pub struct Gpu {
    name: String, load: Option<f32>, used: Option<f32>, total: Option<f32>,
    temp: Option<f32>, watts: Option<f32>, mhz: Option<f32>,
}

#[derive(Serialize)]
pub struct Disk { name: String, used: u64, total: u64 }

#[derive(Serialize)]
pub struct Metrics {
    cpu: f32, ram_used: u64, ram_total: u64, uptime: u64,
    cores: Vec<f32>, ghz: f32, swap_used: u64, swap_total: u64,
    down: f64, up: f64, disks: Vec<Disk>, gpu: Option<Gpu>,
}

fn gpu() -> Option<Gpu> {
    let mut cmd = Command::new("nvidia-smi");
    cmd.args([
        "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,clocks.sm",
        "--format=csv,noheader,nounits",
    ]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let out = cmd.output().ok().filter(|o| o.status.success())?;
    let text = String::from_utf8_lossy(&out.stdout);
    let mut fields = text.lines().next()?.split(',').map(str::trim);
    let name = fields.next()?.to_string();
    let v: Vec<Option<f32>> = fields.map(|s| s.parse().ok()).collect();
    match v[..] {
        [load, used, total, temp, watts, mhz] => Some(Gpu { name, load, used, total, temp, watts, mhz }),
        _ => None,
    }
}

#[tauri::command]
pub async fn get_metrics(monitor: tauri::State<'_, Monitor>) -> Result<Metrics, String> {
    let gpu = gpu();
    let mut guard = monitor.0.lock().map_err(|e| e.to_string())?;
    let (sys, net, last) = &mut *guard;
    sys.refresh_cpu_specifics(CpuRefreshKind::nothing().with_cpu_usage().with_frequency());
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
        cores: sys.cpus().iter().map(|c| c.cpu_usage()).collect(),
        ghz: sys.cpus().first().map_or(0.0, |c| c.frequency() as f32 / 1000.0),
        swap_used: sys.used_swap(),
        swap_total: sys.total_swap(),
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

#[derive(Serialize)]
pub struct Specs { os: String, host: String, cpu: String, cores: Option<usize>, threads: usize, ram: u64, gpu: Option<String>, driver: Option<String> }

#[tauri::command]
pub async fn get_specs() -> Specs {
    let mut sys = System::new();
    sys.refresh_cpu_specifics(CpuRefreshKind::nothing());
    sys.refresh_memory();
    let mut cmd = crate::process::hidden("nvidia-smi");
    cmd.args(["--query-gpu=name,driver_version", "--format=csv,noheader"]);
    let text = cmd.output().ok().filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).to_string()).unwrap_or_default();
    let mut gpu = text.lines().next().unwrap_or("").split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    Specs {
        os: System::long_os_version().unwrap_or_default(),
        host: System::host_name().unwrap_or_default(),
        cpu: sys.cpus().first().map(|c| c.brand().trim().to_string()).unwrap_or_default(),
        cores: System::physical_core_count(),
        threads: sys.cpus().len(),
        ram: sys.total_memory(),
        gpu: gpu.next(),
        driver: gpu.next(),
    }
}

#[derive(Default)]
pub struct Tasks(Mutex<System>);

#[derive(Serialize)]
pub struct Task { name: String, count: u32, cpu: f32, memory: u64 }

// Processes grouped by name, like Task Manager
#[tauri::command]
pub async fn get_tasks(tasks: tauri::State<'_, Tasks>) -> Result<Vec<Task>, String> {
    let mut sys = tasks.0.lock().map_err(|e| e.to_string())?;
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_cpu().with_memory());
    let threads = std::thread::available_parallelism().map_or(1, |n| n.get()) as f32;
    let mut groups = std::collections::HashMap::<String, Task>::new();
    for (pid, p) in sys.processes() {
        if pid.as_u32() == 0 || p.thread_kind().is_some() { continue; }
        let name = p.name().to_string_lossy().to_string();
        let task = groups.entry(name.clone()).or_insert(Task { name, count: 0, cpu: 0.0, memory: 0 });
        task.count += 1;
        task.cpu += p.cpu_usage() / threads;
        task.memory += p.memory();
    }
    Ok(groups.into_values().collect())
}
