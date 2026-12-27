import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { PAGES, type Project, type Scan, type Status } from "../projects";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export default function ProjectForm({ initial, category, running, autoDetect, onSave, onClose }: {
  initial?: Project; category?: string; running: boolean; autoDetect: boolean; onSave: (p: Project, detect: boolean) => Promise<void>; onClose: () => void;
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
  const [description, setDescription] = useState(initial?.description ?? "");
  const [specs, setSpecs] = useState(initial?.specs ?? "");
  const [ports, setPorts] = useState((initial?.ports ?? []).join(", "));
  const [hide, setHide] = useState({
    hide_start: !!initial?.hide_start, hide_logs: !!initial?.hide_logs, hide_remove: !!initial?.hide_remove, hide_status: !!initial?.hide_status,
    hide_info: !!initial?.hide_info, hide_folder: !!initial?.hide_folder, hide_code: !!initial?.hide_code,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const cancelled = useRef(false);
  const started = useRef(false);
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

  // Starts the saved project, waits for its ports, then stops it again.
  async function find() {
    const target = initial!.name;
    const alive = async () => (await invoke<Status[]>("get_statuses")).some((s) => s.name === target);
    let ours = false;
    setBusy(true);
    setMessage("Looking for ports. A first run can take a few minutes.");
    try {
      if (!(await alive())) {
        await invoke("start_project", { name: target });
        ours = true;
      }
      let found: number[] = [];
      let first = 0;
      const end = Date.now() + 180_000;
      while (!cancelled.current && Date.now() < end) {
        await wait(2000);
        const scan = await invoke<Scan>("get_ports");
        const mine = scan.running.find((x) => x.name === target)?.ports ?? [];
        if (mine.length) {
          found = mine;
          first ||= Date.now();
          if (Date.now() - first > 8000) break;
        }
        if (!(await alive())) break;
      }
      if (found.length) setPorts(found.join(", "));
      setMessage(found.length ? "Found. Check the ports, then Save." : "No port found. You can type one.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      if (ours && (await alive())) await invoke("stop_project", { name: target }).catch((e) => setMessage(String(e)));
      setBusy(false);
    }
  }

  useEffect(() => {
    cancelled.current = false;
    if (autoDetect && !started.current) {
      started.current = true;
      find();
    }
    return () => { cancelled.current = true; };
  }, []);

  function detectNow() {
    const rest = extra.split(" ").filter(Boolean);
    const args = npm ? ["run", script, ...rest] : rest;
    const changed = name.trim() !== initial!.name || folder !== initial!.cwd
      || (npm ? "npm.cmd" : program) !== initial!.command || args.join(" ") !== initial!.args.join(" ");
    if (changed) return setMessage("Save your run settings first, then detect.");
    find();
  }

  function submit() {
    if (npm && (!folder || !script)) return setError("Pick a folder and a script.");
    const rest = extra.split(" ").filter(Boolean);
    const list = ports.split(/[\s,]+/).filter(Boolean).map(Number);
    if (list.some((n) => !Number.isInteger(n) || n < 1 || n > 65535)) return setError("Ports are numbers from 1 to 65535.");
    onSave({
      description, specs, ports: list, ...hide,
      name: name.trim(), category: group, cwd: folder,
      command: npm ? "npm.cmd" : program,
      args: npm ? ["run", script, ...rest] : rest,
      git: npm && useGit,
      repo: folder === initial?.cwd ? initial?.repo : "",
    }, npm && detect).catch((e) => setError(String(e)));
  }

  return (
    <div className="modal" role="dialog" aria-label="Project"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="box">
        <h2>{initial ? "Edit project" : "Add project"}</h2>
        <fieldset disabled={running}>
        {running && <small>Stop the project to change how it runs.</small>}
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
        </fieldset>
        <label>Category
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            {PAGES.filter((p) => p !== "Overview" && p !== "System").map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>Specs<textarea value={specs} onChange={(e) => setSpecs(e.target.value)} /></label>
        <label>Ports (separate with commas)<input value={ports} onChange={(e) => setPorts(e.target.value)} /></label>
        {initial && <button disabled={busy} onClick={detectNow}>{busy ? "Detecting…" : "Detect port"}</button>}
        {message && <p role="status">{message}</p>}
        <div className="hides">
          {(["start", "info", "logs", "folder", "code", "remove", "status"] as const).map((item) => {
            const key = `hide_${item}` as const;
            return (
              <label className="check" key={key}>
                <input type="checkbox" checked={hide[key]} onChange={(e) => setHide({ ...hide, [key]: e.target.checked })} />
                Hide {item[0].toUpperCase() + item.slice(1)}
              </label>
            );
          })}
        </div>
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
          <button disabled={busy} onClick={submit}>Save</button>
        </div>
      </div>
    </div>
  );
}
