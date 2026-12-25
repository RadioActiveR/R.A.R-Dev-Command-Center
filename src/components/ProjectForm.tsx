import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { PAGES, type Project } from "../projects";

export default function ProjectForm({ initial, category, onSave, onClose }: {
  initial?: Project; category?: string; onSave: (p: Project, detect: boolean) => Promise<void>; onClose: () => void;
}) {
  const wasNpm = !initial || (initial.command === "npm.cmd" && initial.args[0] === "run");
  const [name, setName] = useState(initial?.name ?? "");
  const [group, setGroup] = useState(initial?.category ?? category ?? "Projects");
  const [npm, setNpm] = useState(wasNpm);
  const [folder, setFolder] = useState(initial?.cwd ?? "");
  const [script, setScript] = useState(wasNpm ? initial?.args[1] ?? "" : "");
  const [program, setProgram] = useState(wasNpm ? "" : initial!.command);
  const [extra, setExtra] = useState((initial?.args.slice(wasNpm ? 2 : 0) ?? []).join(" "));
  const [useGit, setUseGit] = useState(initial?.git ?? false);
  const [detect, setDetect] = useState(!initial);
  const [scripts, setScripts] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setScripts([]);
    setError("");
    if (npm && folder) invoke<string[]>("read_scripts", { folder }).then(setScripts).catch((e) => setError(String(e)));
  }, [npm, folder]);

  async function pick() {
    const path = await open(npm ? { directory: true } : { filters: [{ name: "Programs", extensions: ["exe"] }] });
    if (!path) return;
    if (npm) {
      setFolder(path);
      setScript("");
      if (!name) setName(path.split(/[\\/]/).pop() ?? "");
    } else {
      setProgram(path);
      setFolder(path.replace(/[\\/][^\\/]*$/, ""));
      if (!name) setName((path.split(/[\\/]/).pop() ?? "").replace(/\.exe$/i, ""));
    }
  }

  function submit() {
    if (npm && (!folder || !script)) return setError("Pick a folder and a script.");
    const rest = extra.split(" ").filter(Boolean);
    onSave({
      name: name.trim(), category: group, cwd: folder,
      command: npm ? "npm.cmd" : program,
      args: npm ? ["run", script, ...rest] : rest,
      git: npm && useGit,
      repo: folder === initial?.cwd ? initial?.repo : "",
    }, npm && detect).catch((e) => setError(String(e)));
  }

  return (
    <div className="modal" role="dialog" aria-label="Project">
      <div className="box">
        <h2>{initial ? "Edit project" : "Add project"}</h2>
        <label>Type
          <select value={npm ? "npm" : "exe"} onChange={(e) => { setNpm(e.target.value === "npm"); setFolder(""); setExtra(""); }}>
            <option value="npm">npm script</option>
            <option value="exe">Program (.exe)</option>
          </select>
        </label>
        <button onClick={() => pick().catch((e) => setError(String(e)))}>{npm ? "Choose folder" : "Choose program"}</button>
        <small>{(npm ? folder : program) || "Nothing chosen"}</small>
        {npm && (
          <label>Script
            <select value={script} onChange={(e) => setScript(e.target.value)}>
              <option value="">Pick a script</option>
              {scripts.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        )}
        <label>Extra arguments (optional)
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={npm ? "dev" : ""} />
        </label>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Category
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            {PAGES.filter((p) => p !== "Overview").map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        {npm && (
          <>
            <label className="check"><input type="checkbox" checked={useGit} onChange={(e) => setUseGit(e.target.checked)} />Use Git</label>
            {!initial && (
              <label className="check"><input type="checkbox" checked={detect} onChange={(e) => setDetect(e.target.checked)} />
                Detect port now (this starts the project, then stops it)</label>
            )}
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button onClick={onClose}>Cancel</button>
          <button onClick={submit}>Save</button>
        </div>
      </div>
    </div>
  );
}
