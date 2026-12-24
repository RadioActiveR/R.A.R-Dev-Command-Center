import { useState } from "react";
import type { ProjectsState } from "../hooks/useProjects";
import LogPanel from "./LogPanel";

const uptime = (s: number) =>
  s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

export default function ProjectList({ state, category }: { state: ProjectsState; category?: string }) {
  const [selected, setSelected] = useState("");
  const { config, statuses, logs, error, reload, run } = state;
  const items = config.projects.filter((p) => !category || p.category === category);
  const running = items.filter((p) => statuses.some((s) => s.name === p.name)).length;

  return (
    <section className="box">
      <div className="head">
        <h2>Project status: {running} of {items.length} running</h2>
        <button onClick={reload}>Reload</button>
      </div>
      <small>{config.path}</small>
      {config.error && <p className="error" role="alert">projects.json: {config.error}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {items.map((p) => {
        const s = statuses.find((x) => x.name === p.name);
        return (
          <div className="row" key={p.name}>
            <span>{p.name}<small>{p.category}</small></span>
            <span className={s ? "tag on" : "tag"}>
              {!s ? "Stopped" : s.stopping ? "Stopping" : `Running ${uptime(s.seconds)}`}
            </span>
            <button onClick={() => setSelected(selected === p.name ? "" : p.name)}>Logs</button>
            <button disabled={s?.stopping} onClick={() => run(s ? "stop_project" : "start_project", p.name)}>
              {s ? "Stop" : "Start"}
            </button>
          </div>
        );
      })}
      {items.length === 0 && !config.error && <p>Nothing registered here yet.</p>}
      {items.some((p) => p.name === selected) && <LogPanel name={selected} lines={logs[selected] ?? []} />}
    </section>
  );
}
