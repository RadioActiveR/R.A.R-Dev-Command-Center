import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Gauges, { gb, type MetricsState } from "./Gauges";
import Icon from "./Icons";

type Specs = {
  host?: string; maker?: string; model?: string; cpu?: string; cores?: number; threads?: number; mhz?: number;
  ram?: number; usable?: number; speed?: number; sticks?: number; vram: number | null;
  gpus?: { name: string; driver: string }[]; disks?: { name: string; size: number }[];
  edition?: string; version?: string; build?: string; installed?: string; arch?: string; bios?: string;
  deviceId?: string; productId?: string;
};
type Task = { name: string; count: number; cpu: number; memory: number };
type Row = [label: string, value: string | undefined, secret?: boolean];

// Read once per app start. A failed read is tried again on the next visit.
let cached: Promise<Specs> | null = null;
const readSpecs = () => (cached ??= invoke<Specs>("get_specs").catch((e) => { cached = null; throw e; }));

export default function SystemPage({ metrics }: { metrics: MetricsState }) {
  const [s, setSpecs] = useState<Specs | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sort, setSort] = useState<"cpu" | "memory">("memory");
  const [shown, setShown] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    readSpecs().then(setSpecs).catch((e) => setError(String(e)));
    const read = () => invoke<Task[]>("get_tasks").then(setTasks).catch((e) => setError(String(e)));
    read();
    const timer = setInterval(read, 2000);
    return () => clearInterval(timer);
  }, []);

  const panels: [string, Row[]][] = [
    ["Processor", [
      ["Name", s?.cpu?.trim()],
      ["Cores", s?.cores ? `${s.cores} cores, ${s.threads} threads` : undefined],
      ["Rated speed", s?.mhz ? `${(s.mhz / 1000).toFixed(2)} GHz` : undefined],
    ]],
    ["Memory", [
      ["Installed", s?.ram ? `${gb(s.ram)} GB${s.usable ? ` (${gb(s.usable)} GB usable)` : ""}` : undefined],
      ["Speed", s?.speed ? `${s.speed} MT/s` : undefined],
      ["Modules", s?.sticks ? String(s.sticks) : undefined],
    ]],
    ["Graphics", [
      ...(s?.gpus ?? []).flatMap((g): Row[] => [["Card", g.name], ["Driver", g.driver]]),
      ["NVIDIA memory", s?.vram ? `${(s.vram / 1024).toFixed(0)} GB dedicated` : undefined],
    ]],
    ["Storage", [
      ...(s?.disks ?? []).map((d): Row => [d.name, d.size ? `${gb(d.size)} GB` : undefined]),
      ...(metrics.data?.disks ?? []).map((d): Row => [`Drive ${d.name}`, `${gb(d.used)} of ${gb(d.total)} GB used`]),
    ]],
    ["Windows", [
      ["Edition", s?.edition], ["Version", s?.version], ["OS build", s?.build],
      ["Installed on", s?.installed], ["System type", s?.arch],
    ]],
    ["Device", [
      ["Manufacturer", s?.maker], ["Model", s?.model], ["BIOS", s?.bios],
      ["Device ID", s?.deviceId?.replace(/[{}]/g, ""), true], ["Product ID", s?.productId, true],
    ]],
  ];

  function copy() {
    const text = panels.map(([title, rows]) => [title, ...rows
      // Hidden IDs stay out of the clipboard.
      .filter(([label, , secret]) => !secret || shown.includes(label))
      .map(([label, value]) => `  ${label}: ${value || "n/a"}`)].join("\n")).join("\n\n");
    navigator.clipboard.writeText(`${s?.host ?? ""}\n\n${text}`)
      .then(() => setCopied(true)).catch((e) => setError(String(e)));
  }

  return (
    <>
      <Gauges metrics={metrics} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="split system">
        <section className="box specs">
          <div className="head">
            <h2>{s?.host ?? "Specs"} <small>{s ? `${s.model ?? ""}` : error ? "n/a" : "Reading this device…"}</small></h2>
            <button disabled={!s} onClick={copy}>{copied ? "Copied" : "Copy specs"}</button>
          </div>
          <div className="panels">
            {panels.map(([title, rows]) => (
              <dl key={title}>
                <h3>{title}</h3>
                {rows.map(([label, value, secret], i) => {
                  const open = shown.includes(label);
                  return (
                    <div key={i}>
                      <dt>{label}</dt>
                      <dd>
                        {!value ? "n/a" : secret && !open ? "••••••••••••" : value}
                        {secret && value && (
                          <button className="reveal" aria-pressed={open} aria-label={`${open ? "Hide" : "Show"} ${label}`}
                            onClick={() => setShown(open ? shown.filter((x) => x !== label) : [...shown, label])}>
                            <Icon name="eye" />
                          </button>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            ))}
          </div>
        </section>
        <section className="box projects">
          <div className="head">
            <h2>Processes</h2>
            <button aria-pressed={sort === "cpu"} onClick={() => setSort("cpu")}>CPU</button>
            <button aria-pressed={sort === "memory"} onClick={() => setSort("memory")}>Memory</button>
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
      </div>
    </>
  );
}
