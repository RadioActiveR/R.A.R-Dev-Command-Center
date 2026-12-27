import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Scan, Project, Status } from "../projects";

export type LogLine = { id: number; time: string; name: string; line: string };
let nextId = 0;
type Config = { path: string; projects: Project[]; error: string | null };

export function useProjects() {
  const [config, setConfig] = useState<Config>({ path: "", projects: [], error: null });
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [ports, setPorts] = useState<Scan>({ running: [], busy: [] });

  const addLog = useCallback((name: string, line: string) => {
    const entry = { id: nextId++, time: new Date().toLocaleTimeString("en-GB"), name, line };
    setLogs((l) => [...l, entry].slice(-1000));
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
      addLog(name, `[RDCC] ${e}`);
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

  const clearLogs = () => setLogs([]);

  return { ports, failed, clearLogs, config, statuses, logs, error, reload, run, save };
}

export type ProjectsState = ReturnType<typeof useProjects>;
