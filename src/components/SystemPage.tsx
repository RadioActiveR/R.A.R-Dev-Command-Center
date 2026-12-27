import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Gauges, { gb, type MetricsState } from "./Gauges";

type Specs = { os: string; host: string; cpu: string; cores: number | null; threads: number; ram: number; gpu: string | null; driver: string | null };
type Task = { name: string; count: number; cpu: number; memory: number };

export default function SystemPage({ metrics }: { metrics: MetricsState }) {
  const [specs, setSpecs] = useState<Specs | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sort, setSort] = useState<"cpu" | "memory">("memory");
  const [error, setError] = useState("");

  useEffect(() => {
    invoke<Specs>("get_specs").then(setSpecs).catch((e) => setError(String(e)));
    const read = () => invoke<Task[]>("get_tasks").then(setTasks).catch((e) => setError(String(e)));
    read();
    const timer = setInterval(read, 2000);
    return () => clearInterval(timer);
  }, []);

  const rows = [
    ["Computer", specs?.host],
    ["Operating system", specs?.os],
    ["Processor", specs?.cpu],
    ["Cores", specs && `${specs.cores ?? "n/a"} cores, ${specs.threads} threads`],
    ["Memory", specs && `${gb(specs.ram)} GB`],
    ["Graphics", specs?.gpu],
    ["Graphics driver", specs?.driver],
  ];

  return (
    <>
      <Gauges metrics={metrics} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="split">
        <section className="box projects">
          <div className="head">
            <h2>Processes</h2>
            <button aria-pressed={sort === "cpu"} onClick={() => setSort("cpu")}>By CPU</button>
            <button aria-pressed={sort === "memory"} onClick={() => setSort("memory")}>By memory</button>
          </div>
          <div className="table">
            <table>
              <thead><tr><th>Name</th><th>CPU</th><th>Memory</th></tr></thead>
              <tbody>
                {[...tasks].sort((a, b) => b[sort] - a[sort]).slice(0, 50).map((t) => (
                  <tr key={t.name}>
                    <td>{t.name}{t.count > 1 && ` (${t.count})`}</td>
                    <td>{t.cpu.toFixed(1)}%</td>
                    <td>{(t.memory / 1024 ** 2).toFixed(0)} MB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="box specs">
          <h2>Specs</h2>
          <dl>
            {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "n/a"}</dd></div>)}
          </dl>
        </section>
      </div>
    </>
  );
}
