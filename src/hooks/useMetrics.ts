import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type Metrics = {
  cpu: number; ram_used: number; ram_total: number; uptime: number; down: number; up: number;
  disks: { name: string; used: number; total: number }[];
  gpu: { load: number | null; used: number | null; total: number | null; temp: number | null } | null;
};
export type History = { cpu: number[]; ram: number[]; gpu: number[] };

export function useMetrics(refresh: number) {
  const [data, setData] = useState<Metrics | null>(null);
  const [history, setHistory] = useState<History>({ cpu: [], ram: [], gpu: [] });
  const [error, setError] = useState("");
  const [battery, setBattery] = useState("n/a");

  useEffect(() => {
    let timer: number;
    let alive = true;
    let first = true;
    async function poll() {
      const began = performance.now();
      try {
        if (!(await getCurrentWindow().isMinimized())) {
          const m = await invoke<Metrics>("get_metrics");
          if (!alive) return;
          setData(m);
          setError("");
          // The first CPU sample has nothing to compare against, so keep it off the graph.
          if (!first) {
            const add = (a: number[], v: number | null | undefined) => (v == null ? a : [...a, v].slice(-120));
            setHistory((h) => ({
              cpu: add(h.cpu, m.cpu),
              ram: add(h.ram, (m.ram_used / m.ram_total) * 100),
              gpu: add(h.gpu, m.gpu?.load),
            }));
          }
          first = false;
          const b = await (navigator as any).getBattery?.();
          if (alive && b) setBattery(`${Math.round(b.level * 100)}%${b.charging ? ", charging" : ""}`);
        }
      } catch (e) {
        if (alive) setError(`Couldn’t read system status: ${e}`);
      }
      if (alive) timer = window.setTimeout(poll, Math.max(0, refresh - (performance.now() - began)));
    }
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [refresh]);

  return { data, history, error, battery };
}
