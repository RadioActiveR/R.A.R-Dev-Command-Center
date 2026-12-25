import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Project, Scan, Status } from "../projects";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export default function InfoModal({ project: p, detect, onSave, onClose }: {
  project: Project; detect: boolean; onSave: (changes: Partial<Project>) => Promise<void>; onClose: () => void;
}) {
  const [description, setDescription] = useState(p.description ?? "");
  const [specs, setSpecs] = useState(p.specs ?? "");
  const [ports, setPorts] = useState((p.ports ?? []).join(", "));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const cancelled = useRef(false);
  const started = useRef(false);

  async function find() {
    setBusy(true);
    setMessage("Looking for ports. This can take a few minutes on a first run.");
    const running = async () => (await invoke<Status[]>("get_statuses")).some((s) => s.name === p.name);
    let ours = false;
    try {
      if (!(await running())) {
        await invoke("start_project", { name: p.name });
        ours = true;
      }
      let found: number[] = [];
      let first = 0;
      const end = Date.now() + 180_000;
      while (!cancelled.current && Date.now() < end) {
        await wait(2000);
        const scan = await invoke<Scan>("get_ports");
        const mine = scan.running.find((x) => x.name === p.name)?.ports ?? [];
        if (mine.length) {
          found = mine;
          first ||= Date.now();
          // Wait a little longer for any other ports.
          if (Date.now() - first > 8000) break;
        }
        if (!(await running())) break;
      }
      if (found.length) setPorts(found.join(", "));
      setMessage(found.length ? "Found. Check the ports, then Save." : "No port found. You can type one.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      if (ours && (await running())) await invoke("stop_project", { name: p.name }).catch((e) => setMessage(String(e)));
      setBusy(false);
    }
  }

  useEffect(() => {
    cancelled.current = false;
    if (detect && !started.current) {
      started.current = true;
      find();
    }
    return () => { cancelled.current = true; };
  }, []);

  function submit() {
    const list = ports.split(/[\s,]+/).filter(Boolean).map(Number);
    if (list.some((n) => !Number.isInteger(n) || n < 1 || n > 65535)) return setMessage("Ports are numbers from 1 to 65535.");
    onSave({ description, specs, ports: list }).then(onClose).catch((e) => setMessage(String(e)));
  }

  return (
    <div className="modal" role="dialog" aria-label={`Info about ${p.name}`}>
      <div className="box">
        <h2>{p.name}</h2>
        <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>Specs<textarea value={specs} onChange={(e) => setSpecs(e.target.value)} /></label>
        <small>Folder: {p.cwd || "n/a"}</small>
        <small>Runs: {p.command} {p.args.join(" ")}</small>
        <small>Repository: {p.repo || "not confirmed yet"}</small>
        <label>Ports (separate with commas)<input value={ports} onChange={(e) => setPorts(e.target.value)} /></label>
        <button disabled={busy} onClick={find}>{busy ? "Detecting…" : "Detect port"}</button>
        {message && <p role="status">{message}</p>}
        <div className="actions">
          <button onClick={onClose}>Close</button>
          <button disabled={busy} onClick={submit}>Save</button>
        </div>
      </div>
    </div>
  );
}
