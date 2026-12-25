import { openUrl } from "@tauri-apps/plugin-opener";
import type { Project, Scan, Status } from "../projects";

export default function PortsPanel({ projects, statuses, scan }: { projects: Project[]; statuses: Status[]; scan: Scan }) {
  const rows = projects.flatMap((p) => {
    const active = statuses.some((s) => s.name === p.name);
    const live = scan.running.find((x) => x.name === p.name)?.ports ?? [];
    return (live.length ? live : p.ports ?? []).map((port) => ({ name: p.name, port, active }));
  });
  return (
    <section className="box ports">
      <h2>Network &amp; Ports</h2>
      <div>
        {rows.map((r) => {
          const taken = !r.active && scan.busy.includes(r.port);
          const shared = rows.filter((x) => x.port === r.port && x.name !== r.name).map((x) => x.name);
          return (
            <div className="port" key={`${r.name}:${r.port}`}>
              <span>{r.name}{shared.length > 0 && <small className="warn">⚠ Same port as {shared.join(", ")}</small>}</span>
              <button title={`Open http://localhost:${r.port}`} disabled={!r.active}
                onClick={() => openUrl(`http://localhost:${r.port}`).catch(console.error)}>:{r.port}</button>
              <span className={r.active ? "tag live" : taken ? "tag warn" : "tag"}>
                {r.active ? "● Active" : taken ? "⚠ In use elsewhere" : "○ Inactive"}
              </span>
            </div>
          );
        })}
        {rows.length === 0 && <small>No known ports yet. Start a project or add one in its Info.</small>}
      </div>
    </section>
  );
}
