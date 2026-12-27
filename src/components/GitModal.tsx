import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Project } from "../projects";

type GitInfo = { changes: string[]; remote: string | null; branch: string; last_tag: string | null };

export default function GitModal({ project: p, onRepo, onClose }: {
  project: Project; onRepo: (url: string) => Promise<void>; onClose: () => void;
}) {
  const [info, setInfo] = useState<GitInfo | null>(null);
  const [url, setUrl] = useState("");
  const [tag, setTag] = useState("");
  const [title, setTitle] = useState("");
  const [changes, setChanges] = useState("Changes Added:\n- ");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const folder = p.cwd;

  useEffect(() => {
    invoke<GitInfo>("git_info", { folder })
      .then((i) => { setInfo(i); setUrl(i.remote ?? ""); })
      .catch((e) => setError(String(e)));
  }, [folder]);

  async function act(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(String(e));
    }
    setBusy(false);
  }

  const confirm = () => act(async () => {
    await invoke("git_set_remote", { folder, url: url.trim() });
    await onRepo(url.trim());
  });
  const push = () => act(async () => {
    await invoke("git_push", { folder, tag: tag.trim(), title, changes });
    setDone(true);
  });

  return (
    <div className="modal" role="dialog" aria-label={`Git for ${p.name}`}
      onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="box">
        <h2>Git: {p.name}</h2>
        {!info && !error && <p>Checking the repository…</p>}
        {done && <p className="success" role="status">Pushed Successfully</p>}
        {info && !done && !p.repo && (
          <>
            <label>Is this the right GitHub repository?
              <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/you/project.git" />
            </label>
            <button disabled={busy || !url.trim()} onClick={confirm}>Confirm repository</button>
          </>
        )}
        {info && !done && p.repo && (
          <>
            <small>{info.remote} ({info.branch})</small>
            <small>{info.changes.length} changed</small>
            <pre className="files">{info.changes.join("\n") || "No uncommitted changes."}</pre>
            <label>Version (last tag: {info.last_tag ?? "none"})
              <input value={tag} placeholder="v0.1.0" onChange={(e) => { setTag(e.target.value); setTitle(`Release ${e.target.value}`); }} />
            </label>
            <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <label>Changes<textarea rows={6} value={changes} onChange={(e) => setChanges(e.target.value)} /></label>
            <button className="primary" disabled={busy || !tag.trim()} onClick={push}>
              {busy ? "Pushing…" : "Commit, tag and push"}
            </button>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button disabled={busy} onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
