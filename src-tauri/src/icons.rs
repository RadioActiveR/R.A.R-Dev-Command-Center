use crate::process::hidden;
use base64::{engine::general_purpose::STANDARD, Engine};
use std::{fs, path::Path};

const COMMON: [&str; 12] = [
    "src-tauri/icons/128x128.png", "src-tauri/icons/icon.png", "public/favicon.svg", "public/favicon.png",
    "public/favicon.ico", "favicon.ico", "icon.png", "icon.ico", "app.ico", "assets/icon.png", "assets/icon.ico", "icon.svg",
];

// Reads the large icon stored inside a program.
const FROM_EXE: &str = r#"
Add-Type -AssemblyName System.Drawing
Add-Type -Name Native -Namespace Rdcc -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern uint PrivateExtractIcons(string file, int index, int cx, int cy, System.IntPtr[] icons, int[] ids, uint count, uint flags);'
$h = New-Object System.IntPtr[] 1
[void][Rdcc.Native]::PrivateExtractIcons($env:RDCC_EXE, 0, 128, 128, $h, (New-Object int[] 1), 1, 0)
if ($h[0] -ne [System.IntPtr]::Zero) {
  $m = New-Object System.IO.MemoryStream
  [System.Drawing.Icon]::FromHandle($h[0]).ToBitmap().Save($m, [System.Drawing.Imaging.ImageFormat]::Png)
  [Convert]::ToBase64String($m.ToArray())
}
"#;

fn read(path: &Path) -> Option<String> {
    let kind = match path.extension()?.to_str()?.to_lowercase().as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "ico" => "image/x-icon",
        "svg" => "image/svg+xml",
        _ => return None,
    };
    if fs::metadata(path).ok()?.len() > 2_000_000 {
        return None;
    }
    Some(format!("data:{kind};base64,{}", STANDARD.encode(fs::read(path).ok()?)))
}

// None means the default RDCC folder is drawn.
#[tauri::command]
pub async fn project_icon(icon: String, command: String, cwd: String) -> Option<String> {
    if let Some(chosen) = read(Path::new(&icon)) {
        return Some(chosen);
    }
    if command.to_lowercase().ends_with(".exe") {
        // The script is passed with quotes, which -EncodedCommand keeps intact.
        let utf16: Vec<u8> = FROM_EXE.encode_utf16().flat_map(u16::to_le_bytes).collect();
        let out = hidden("powershell")
            .args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &STANDARD.encode(utf16)])
            .env("RDCC_EXE", &command).output().ok()?;
        let text = String::from_utf8_lossy(&out.stdout).trim().to_string();
        return (!text.is_empty()).then(|| format!("data:image/png;base64,{text}"));
    }
    if cwd.is_empty() {
        return None;
    }
    COMMON.iter().find_map(|file| read(&Path::new(&cwd).join(file)))
}
