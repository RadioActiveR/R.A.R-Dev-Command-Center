import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Project } from "../projects";

type GitInfo = { changes: string[]; remote: string | null; branch: string; last_tag: string | null };

const BLANK = { tag: "", title: "", changes: "Changes Added:\n- " };

export default function GitModal({ project: p, onRepo, onClose }: {
  project: Project; onRepo: (url: string) => Promise<void>; onClose: () => void;
}) {
  const [info, setInfo] = useState<GitInfo | null>(null);
  const [url, setUrl] = useState("");
  const draftKey = `gitDraft:${p.name}`;
  const [draft] = useState(() => {
    try {
      return { ...BLANK, ...JSON.parse(localStorage.getItem(draftKey) ?? "{}") } as typeof BLANK;
    } catch {
      return BLANK;
    }
  });
  const [tag, setTag] = useState(draft.tag);
  const [title, setTitle] = useState(draft.title);
  const [changes, setChanges] = useState(draft.changes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const folder = p.cwd;

  // Saved as you type. A successful push removes it.
  useEffect(() => {
    if (done || (!tag && !title && changes === BLANK.changes)) localStorage.removeItem(draftKey);
    else localStorage.setItem(draftKey, JSON.stringify({ tag, title, changes }));
  }, [tag, title, changes, done, draftKey]);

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

  // v0.1.10 becomes v0.1.11, keeping whatever surrounds the last number.
  const nextTag = info?.last_tag?.match(/\d/)
    ? info.last_tag.replace(/(\d+)(\D*)$/, (_, n: string, rest: string) => String(Number(n) + 1).padStart(n.length, "0") + rest)
    : "";
  const fill = (value: string) => { setTag(value); setTitle(`Release ${value}`); };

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
              <input value={tag} placeholder={nextTag || "v0.1.0"}
                onChange={(e) => fill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Tab" || e.shiftKey || tag || !nextTag) return;
                  e.preventDefault();
                  fill(nextTag);
                }} />
            </label>
            <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <label>Changes<textarea rows={6} value={changes} onChange={(e) => setChanges(e.target.value)} /></label>
            <button className="primary" disabled={busy || !tag.trim()} onClick={push}>
              {busy ? "Pushing…" : "Commit, tag and push"}
            </button>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          {!done && <button disabled={busy} onClick={() => { setTag(""); setTitle(""); setChanges(BLANK.changes); }}>Clear draft</button>}<button disabled={busy} onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
