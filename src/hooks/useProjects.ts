import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Project, Status } from "../projects";

type Config = { path: string; projects: Project[]; error: string | null };

export function useProjects() {
  const [config, setConfig] = useState<Config>({ path: "", projects: [], error: null });
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [logs, setLogs] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");

  const reload = useCallback(() => {
    setError("");
    invoke<Config>("get_config").then(setConfig).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    reload();
    const unlisten = listen<{ name: string; line: string }>("log", ({ payload: p }) =>
      setLogs((l) => ({ ...l, [p.name]: [...(l[p.name] ?? []), p.line].slice(-300) })),
    );
    const timer = setInterval(() => {
      invoke<Status[]>("get_statuses").then(setStatuses).catch((e) => setError(String(e)));
    }, 1000);
    return () => { clearInterval(timer); unlisten.then((f) => f()); };
  }, [reload]);

  const run = (command: "start_project" | "stop_project", name: string) => {
    setError("");
    invoke(command, { name }).catch((e) => setError(String(e)));
  };

  const save = async (projects: Project[]) => {
    await invoke("save_projects", { projects });
    reload();
  };

  return { config, statuses, logs, error, reload, run, save };
}

export type ProjectsState = ReturnType<typeof useProjects>;
