use crate::process::hidden;
use serde::Serialize;

fn git(folder: &str, args: &[&str]) -> Result<String, String> {
    let out = hidden("git").current_dir(folder).args(args)
        .env("GIT_TERMINAL_PROMPT", "0") // fail instead of waiting for typed input
        .output().map_err(|e| format!("Couldn’t run git: {e}"))?;
    if out.status.success() {
        return Ok(String::from_utf8_lossy(&out.stdout).trim_end().to_string());
    }
    let why = [out.stderr, out.stdout].iter().map(|b| String::from_utf8_lossy(b).trim().to_string())
        .collect::<Vec<_>>().join("\n");
    Err(format!("git {} failed: {}", args[0], why.trim()))
}

#[derive(Serialize)]
pub struct GitInfo { changes: Vec<String>, remote: Option<String>, branch: String, last_tag: Option<String> }

#[tauri::command]
pub async fn git_info(folder: String) -> Result<GitInfo, String> {
    let changes = git(&folder, &["status", "--porcelain"])?.lines().map(String::from).collect();
    Ok(GitInfo {
        changes,
        remote: git(&folder, &["remote", "get-url", "origin"]).ok(),
        branch: git(&folder, &["branch", "--show-current"])?,
        last_tag: git(&folder, &["describe", "--tags", "--abbrev=0"]).ok(),
    })
}

#[tauri::command]
pub async fn git_set_remote(folder: String, url: String) -> Result<(), String> {
    if url.is_empty() || url.starts_with('-') {
        return Err("Enter the repository URL".into());
    }
    match git(&folder, &["remote", "get-url", "origin"]) {
        Ok(old) if old == url => Ok(()),
        Ok(_) => git(&folder, &["remote", "set-url", "origin", &url]).map(|_| ()),
        Err(_) => git(&folder, &["remote", "add", "origin", &url]).map(|_| ()),
    }
}

// Safe to run again after a failed push: finished steps are skipped.
#[tauri::command]
pub async fn git_push(folder: String, tag: String, title: String, changes: String) -> Result<(), String> {
    if tag.is_empty() || tag.starts_with('-') || title.trim().is_empty() {
        return Err("Enter a version and a title".into());
    }
    git(&folder, &["check-ref-format", &format!("refs/tags/{tag}")])
        .map_err(|_| format!("“{tag}” isn’t a valid tag name"))?;
    let branch = git(&folder, &["branch", "--show-current"])?;
    if branch.is_empty() {
        return Err("No branch is checked out".into());
    }
    let dirty = !git(&folder, &["status", "--porcelain"])?.is_empty();
    let tagged = git(&folder, &["rev-parse", "-q", "--verify", &format!("refs/tags/{tag}^{{commit}}")]).ok();
    if tagged.is_some() && (dirty || tagged != git(&folder, &["rev-parse", "HEAD"]).ok()) {
        return Err(format!("Tag {tag} already exists. Use a new version."));
    }
    if dirty {
        git(&folder, &["add", "."])?;
        let mut args = vec!["commit", "-m", title.trim()];
        if !changes.trim().is_empty() {
            args.extend(["-m", changes.trim()]);
        }
        git(&folder, &args)?;
    }
    if tagged.is_none() {
        git(&folder, &["tag", &tag])?;
    }
    git(&folder, &["push", "origin", &branch])?;
    git(&folder, &["push", "origin", &format!("refs/tags/{tag}")])?;
    Ok(())
}
