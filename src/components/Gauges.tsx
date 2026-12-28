import type { useMetrics } from "../hooks/useMetrics";
import Gauge from "./Gauge";
import { useContext } from "react";
import { OpenTerminal } from "../hooks/useTerminal";

export type MetricsState = ReturnType<typeof useMetrics>;
export const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
const show = (v: number | null | undefined, unit: string) => (v == null ? "n/a" : `${v}${unit}`);

export default function Gauges({ metrics }: { metrics: MetricsState }) {
  const { data: m, history, error, battery } = metrics;
  const openTerminal = useContext(OpenTerminal);
  const g = m?.gpu;
  const last = (a: number[]) => a[a.length - 1] ?? null;
  const vram = g?.used != null && g.total != null
    ? `${(g.used / 1024).toFixed(1)} of ${(g.total / 1024).toFixed(1)} GB` : "n/a";
  const none = m && !g ? "nvidia-smi didn’t respond" : "n/a";

  const rate = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB/s` : `${(b / 1024).toFixed(0)} KB/s`);
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid">
        <Gauge label="CPU" color="var(--hack)" value={last(history.cpu)} points={history.cpu}>
          <small>{m ? `${m.ghz.toFixed(2)} GHz, ${m.cores.length} threads` : "n/a"}</small>
          <div className="cores" aria-label="Load per CPU thread">
            {m?.cores.map((c, i) => <i key={i} style={{ height: `${Math.max(6, c)}%` }} />)}
          </div>
        </Gauge>
        <Gauge label="RAM" color="var(--nuke)" value={last(history.ram)} points={history.ram}>
          <small>{m ? `${gb(m.ram_used)} of ${gb(m.ram_total)} GB` : "n/a"}</small>
          <small>Swap {m ? `${gb(m.swap_used)} of ${gb(m.swap_total)} GB` : "n/a"}</small>
        </Gauge>
        <Gauge label="GPU" color="var(--tech)" value={g?.load ?? null} points={history.gpu}>
          <small>{g?.name ?? none}</small>
          <small>{show(g?.temp, " °C")} · {show(g?.watts, " W")} · {show(g?.mhz, " MHz")}</small>
        </Gauge>
        <Gauge label="GPU memory" color="var(--mem)" points={history.vram}
          value={g?.used != null && g.total ? (g.used / g.total) * 100 : null}>
          <small>Dedicated</small>
          <small>{vram}</small>
        </Gauge>
      </div>
      <div className="box readouts">
        {m?.disks.map((d) => <span key={d.name}>Disk {d.name} <b>{gb(d.used)} of {gb(d.total)} GB used, {gb(d.total - d.used)} GB free</b></span>)}
        <span>Net <b>↓ {m ? rate(m.down) : "n/a"} ↑ {m ? rate(m.up) : "n/a"}</b></span>
        <span>Battery <b>{battery}</b></span>
        <span>Uptime <b>{m ? `${Math.floor(m.uptime / 3600)} h ${Math.floor((m.uptime % 3600) / 60)} min` : "n/a"}</b></span>
        <button className="open-term" onClick={() => openTerminal("Terminal", "")}>&gt;_ Open Terminal</button>
      </div>
    </>
  );
}
