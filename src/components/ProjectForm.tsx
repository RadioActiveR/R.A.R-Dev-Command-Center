import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { refreshIcons } from "./ProjectIcon";
import { PAGES, type Project, type Scan, type Status } from "../projects";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export default function ProjectForm({ initial, category, running, autoDetect, onSave, onClose }: {
  initial?: Project; category?: string; running: boolean; autoDetect: boolean; onSave: (p: Project, detect: boolean) => Promise<void>; onClose: () => void;
}) {
  const was = !initial || (initial.command === "npm.cmd" && initial.args[0] === "run") ? "npm"
    : initial.command === "python" ? "python" : "exe";
  const [name, setName] = useState(initial?.name ?? "");
  const [group, setGroup] = useState(initial?.category ?? category ?? "Projects");
  const [kind, setKind] = useState<"npm" | "python" | "exe">(was);
  const npm = kind === "npm";
  const [folder, setFolder] = useState(initial?.cwd ?? "");
  const [script, setScript] = useState(was === "npm" ? initial?.args[1] ?? "" : was === "python" ? initial!.args[0] ?? "" : "");
  const [program, setProgram] = useState(was === "exe" ? initial!.command : "");
  const [extra, setExtra] = useState((initial?.args.slice(was === "npm" ? 2 : was === "python" ? 1 : 0) ?? []).join(" "));
  const [useGit, setUseGit] = useState(initial?.git ?? false);
  const [detect, setDetect] = useState(!initial);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [specs, setSpecs] = useState(initial?.specs ?? "");
  const [ports, setPorts] = useState((initial?.ports ?? []).join(", "));
  const [hide, setHide] = useState({
    hide_start: !!initial?.hide_start, hide_logs: !!initial?.hide_logs, hide_remove: !!initial?.hide_remove, hide_status: !!initial?.hide_status,
    hide_info: !!initial?.hide_info, hide_folder: !!initial?.hide_folder, hide_code: !!initial?.hide_code, hide_terminal: !!initial?.hide_terminal,
  });
  const [icon, setIcon] = useState(initial?.icon ?? "");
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
    const path = await open(npm ? { directory: true } : {
      filters: [kind === "python" ? { name: "Python scripts", extensions: ["py", "pyw"] } : { name: "Programs", extensions: ["exe"] }],
    });
    if (!path) return;
    const file = path.split(/[\\/]/).pop() ?? "";
    if (npm) {
      setFolder(path);
      setScript("");
    } else {
      if (kind === "python") setScript(path);
      else setProgram(path);
      setFolder(path.replace(/[\\/][^\\/]*$/, ""));
    }
    if (!name) setName(file.replace(/\.(exe|pyw?)$/i, ""));
  }

  // What will be run, as stored in projects.json
  function launch() {
    const rest = extra.split(" ").filter(Boolean);
    if (npm) return { command: "npm.cmd", args: ["run", script, ...rest] };
    if (kind === "python") return { command: "python", args: [script, ...rest] };
    return { command: program, args: rest };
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
    const { command, args } = launch();
    const changed = name.trim() !== initial!.name || folder !== initial!.cwd
      || command !== initial!.command || args.join(" ") !== initial!.args.join(" ");
    if (changed) return setMessage("Save your run settings first, then detect.");
    find();
  }

  function submit() {
    if (npm && (!folder || !script)) return setError("Pick a folder and a script.");
    if (kind === "python" && !script) return setError("Pick a Python file.");
    const list = ports.split(/[\s,]+/).filter(Boolean).map(Number);
    if (list.some((n) => !Number.isInteger(n) || n < 1 || n > 65535)) return setError("Ports are numbers from 1 to 65535.");
    onSave({
      description, specs, ports: list, icon, ...hide,
      name: name.trim(), category: group, cwd: folder,
      ...launch(),
      git: kind !== "exe" && useGit,
      repo: folder === initial?.cwd ? initial?.repo : "",
    }, kind !== "exe" && detect).catch((e) => setError(String(e)));
  }

  return (
    <div className="modal" role="dialog" aria-label="Project"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="box">
        <h2>{initial ? "Edit project" : "Add project"}</h2>
        <fieldset disabled={running}>
        {running && <small>Stop the project to change how it runs.</small>}
        <label>Type
          <select value={kind} onChange={(e) => {
            const next = e.target.value as typeof kind;
            setKind(next); setFolder(""); setScript(""); setProgram(""); setExtra("");
            setDetect(!initial && next === "npm");
          }}>
            <option value="npm">npm script</option>
            <option value="python">Python script (.py, .pyw)</option>
            <option value="exe">Program (.exe)</option>
          </select>
        </label>
        <button onClick={() => pick().catch((e) => setError(String(e)))}>{npm ? "Choose folder" : kind === "python" ? "Choose Python file" : "Choose program"}</button>
        <small>{(npm ? folder : kind === "python" ? script : program) || "Nothing chosen"}</small>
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
        <div className="iconpick">
          <span>Icon</span>
          <button onClick={() => open({ filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "ico", "svg"] }] })
            .then((path) => path && setIcon(path)).catch((e) => setError(String(e)))}>Choose image</button>
          {initial && <button onClick={() => refreshIcons(initial)}>Refresh icon</button>}
          {icon && <button onClick={() => setIcon("")}>Use automatic</button>}
          <small>{icon || "Automatic"}</small>
        </div>
        <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>Specs<textarea value={specs} onChange={(e) => setSpecs(e.target.value)} /></label>
        <label>Ports (separate with commas)<input value={ports} onChange={(e) => setPorts(e.target.value)} /></label>
        {initial && <button disabled={busy} onClick={detectNow}>{busy ? "Detecting…" : "Detect port"}</button>}
        {message && <p role="status">{message}</p>}
        <div className="hides">
          {(["start", "info", "logs", "folder", "code", "terminal", "remove", "status"] as const).map((item) => {
            const key = `hide_${item}` as const;
            return (
              <label className="check" key={key}>
                <input type="checkbox" checked={hide[key]} onChange={(e) => setHide({ ...hide, [key]: e.target.checked })} />
                Hide {item[0].toUpperCase() + item.slice(1)}
              </label>
            );
          })}
        </div>
        {kind !== "exe" && (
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
