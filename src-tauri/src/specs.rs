use crate::process::hidden;
use serde_json::Value;

// Asked from Windows each time, so it always describes the current device.
const SCRIPT: &str = r#"
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$cs = Get-CimInstance Win32_ComputerSystem
$os = Get-CimInstance Win32_OperatingSystem
$cpu = @(Get-CimInstance Win32_Processor)[0]
$ram = @(Get-CimInstance Win32_PhysicalMemory)
$nt = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object { @{ name = $_.Name; driver = $_.DriverVersion } })
$disks = @(Get-CimInstance Win32_DiskDrive | ForEach-Object { @{ name = $_.Model; size = $_.Size } })
$installed = $null
if ($os.InstallDate) { $installed = $os.InstallDate.ToString('dd/MM/yyyy') }
@{
  host = $cs.DNSHostName; maker = $cs.Manufacturer; model = $cs.Model
  cpu = $cpu.Name; cores = $cpu.NumberOfCores; threads = $cpu.NumberOfLogicalProcessors; mhz = $cpu.MaxClockSpeed
  ram = ($ram | Measure-Object Capacity -Sum).Sum; usable = $cs.TotalPhysicalMemory
  speed = @($ram)[0].ConfiguredClockSpeed; sticks = $ram.Count
  gpus = $gpus; disks = $disks
  edition = $os.Caption; version = $nt.DisplayVersion; build = "$($os.BuildNumber).$($nt.UBR)"
  installed = $installed; arch = $os.OSArchitecture; bios = (Get-CimInstance Win32_BIOS).SMBIOSBIOSVersion
  deviceId = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\SQMClient').MachineId
  productId = $nt.ProductId
} | ConvertTo-Json -Depth 4
"#;

#[tauri::command]
pub async fn get_specs() -> Result<Value, String> {
    let out = hidden("powershell").args(["-NoProfile", "-NonInteractive", "-Command", SCRIPT])
        .output().map_err(|e| format!("Couldn’t read specs: {e}"))?;
    let mut specs: Value = serde_json::from_slice(&out.stdout)
        .map_err(|_| format!("Couldn’t read specs: {}", String::from_utf8_lossy(&out.stderr).trim()))?;
    // Windows misreports video memory above 4 GB, so ask the NVIDIA tool.
    let vram = hidden("nvidia-smi").args(["--query-gpu=memory.total", "--format=csv,noheader,nounits"])
        .output().ok().filter(|o| o.status.success())
        .and_then(|o| String::from_utf8_lossy(&o.stdout).lines().next()?.trim().parse::<u64>().ok());
    specs["vram"] = vram.map_or(Value::Null, Value::from);
    Ok(specs)
}
