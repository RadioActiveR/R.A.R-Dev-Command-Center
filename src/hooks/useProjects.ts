import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { plain, stamp } from "../logText";
import type { Scan, Project, Status } from "../projects";

export type LogLine = { id: number; time: string; name: string; line: string };
// Raw output of one project. total counts everything ever received.
export type Buffer = { text: string; total: number };
// The same output twice: as received, and with the time on each line.
export type Raw = Buffer & { timed: Buffer };
const add = (b: Buffer, chunk: string): Buffer =>
  ({ text: (b.text + chunk).slice(-200_000), total: b.total + chunk.length });
const EMPTY = { text: "", total: 0 };
let nextId = 0;
type Config = { path: string; projects: Project[]; error: string | null };

export function useProjects() {
  const [config, setConfig] = useState<Config>({ path: "", projects: [], error: null });
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [ports, setPorts] = useState<Scan>({ running: [], busy: [] });

  const raw = useRef<Record<string, Raw>>({});
  const partial = useRef<Record<string, string>>({});
  const atStart = useRef<Record<string, boolean>>({});
  const [, setReceived] = useState(0);

  const addLog = useCallback((name: string, chunk: string) => {
    const time = new Date().toLocaleTimeString("en-GB");
    const old = raw.current[name] ?? { ...EMPTY, timed: EMPTY };
    const [timed, start] = stamp(chunk, time, atStart.current[name] ?? true);
    atStart.current[name] = start;
    raw.current[name] = { ...add(old, chunk), timed: add(old.timed, timed) };
    setReceived((n) => n + 1);
    const lines = ((partial.current[name] ?? "") + chunk).split("\n");
    partial.current[name] = lines.pop()!.slice(-4000);
    const added = lines.map(plain).filter(Boolean).map((line) => ({ id: nextId++, time, name, line }));
    if (added.length) setLogs((l) => [...l, ...added].slice(-1000));
  }, []);

  const reload = useCallback(() => {
    setError("");
    return invoke<Config>("get_config").then(setConfig).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    void reload();
    const unlisten = listen<{ name: string; line: string }>("log", ({ payload: p }) =>
      addLog(p.name, p.line),
    );
    const timer = setInterval(() => {
      invoke<Status[]>("get_statuses").then(setStatuses).catch((e) => setError(String(e)));
    }, 1000);
    const scan = setInterval(() => {
      invoke<Scan>("get_ports").then(setPorts).catch((e) => setError(String(e)));
    }, 3000);
    return () => { clearInterval(scan); clearInterval(timer); unlisten.then((f) => f()); };
  }, [reload, addLog]);

  const run = (command: "start_project" | "stop_project", name: string) => {
    setError("");
    setFailed(({ [name]: _, ...rest }) => rest);
    invoke(command, { name }).catch((e) => {
      setFailed((f) => ({ ...f, [name]: String(e) }));
      addLog(name, `[RDCC] ${e}\r\n`);
    });
  };

  const save = async (projects: Project[]) => {
    await invoke("save_projects", { projects });
    await reload();
  };

  // Remember ports for projects that have none saved, once they have had time to start.
  useEffect(() => {
    let changed = false;
    const next = config.projects.map((p) => {
      const found = ports.running.find((x) => x.name === p.name)?.ports ?? [];
      const age = statuses.find((x) => x.name === p.name)?.seconds ?? 0;
      if (p.ports?.length || !found.length || age < 20) return p;
      changed = true;
      return { ...p, ports: found };
    });
    if (changed && !config.error) save(next).catch((e) => setError(String(e)));
  }, [ports]);

  const clearLogs = () => {
    raw.current = {};
    partial.current = {};
    atStart.current = {};
    setLogs([]);
  };

  return { raw: raw.current, ports, failed, clearLogs, config, statuses, logs, error, reload, run, save };
}

export type ProjectsState = ReturnType<typeof useProjects>;
