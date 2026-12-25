import { useMetrics } from "../hooks/useMetrics";
import type { ProjectsState } from "../hooks/useProjects";
import Gauge from "./Gauge";
import ProjectList from "./ProjectList";

const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
const rate = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB/s` : `${(b / 1024).toFixed(0)} KB/s`);

export default function Overview({ projects, refresh }: { projects: ProjectsState; refresh: number }) {
  const { data: m, history, error, battery } = useMetrics(refresh);
  const g = m?.gpu;
  const pct = (v: number | null | undefined) => (v == null ? "n/a" : `${Math.round(v)}%`);
  const vram = g?.used != null && g.total != null
    ? `VRAM ${(g.used / 1024).toFixed(1)} of ${(g.total / 1024).toFixed(1)} GB`
    : "VRAM n/a";
  const up = m ? `${Math.floor(m.uptime / 3600)} h ${Math.floor((m.uptime % 3600) / 60)} min` : "n/a";

  return (
    <>
      <h2>Laptop status</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid">
        <Gauge label="CPU" value={pct(history.cpu.length ? m?.cpu : null)} detail="All cores" points={history.cpu} />
        <Gauge label="RAM" value={pct(history.ram[history.ram.length - 1])}
          detail={m ? `${gb(m.ram_used)} of ${gb(m.ram_total)} GB` : "n/a"} points={history.ram} />
        <Gauge label="GPU" value={pct(g?.load)}
          detail={m && !g ? "n/a: nvidia-smi didn’t respond" : `${vram}, ${g?.temp ?? "n/a"} °C`} points={history.gpu} />
      </div>
      <dl className="box readouts">
        {m?.disks.map((d) => (
          <div key={d.name}><dt>Disk {d.name}</dt><dd>{gb(d.used)} of {gb(d.total)} GB</dd></div>
        ))}
        <div><dt>Download</dt><dd>{m ? rate(m.down) : "n/a"}</dd></div>
        <div><dt>Upload</dt><dd>{m ? rate(m.up) : "n/a"}</dd></div>
        <div><dt>Battery</dt><dd>{battery}</dd></div>
        <div><dt>Uptime</dt><dd>{up}</dd></div>
      </dl>
      <ProjectList state={projects} />
    </>
  );
}
