import { useState } from "react";
import type { ProjectsState } from "../hooks/useProjects";
import LogPanel from "./LogPanel";
import ProjectForm from "./ProjectForm";
import type { Project } from "../projects";

const uptime = (s: number) =>
  s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

export default function ProjectList({ state, category }: { state: ProjectsState; category?: string }) {
  const [selected, setSelected] = useState("");
  const [form, setForm] = useState<{ old?: Project } | null>(null);
  const [doomed, setDoomed] = useState("");
  const [failed, setFailed] = useState("");
  const { config, statuses, logs, error, reload, run, save } = state;
  const items = config.projects.filter((p) => !category || p.category === category);
  const running = items.filter((p) => statuses.some((s) => s.name === p.name)).length;

  return (
    <section className="box">
      <div className="head">
        <h2>Project status: {running} of {items.length} running</h2>
        <span className="actions">
          <button disabled={!!config.error} onClick={() => setForm({})}>Add project</button>
          <button onClick={reload}>Reload</button>
        </span>
      </div>
      <small>{config.path}</small>
      {config.error && <p className="error" role="alert">projects.json: {config.error}</p>}
      {failed && <p className="error" role="alert">{failed}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {items.map((p) => {
        const s = statuses.find((x) => x.name === p.name);
        return (
          <div className="row" key={p.name}>
            <span>{p.name}<small>{p.category}</small></span>
            <span className={s ? "tag on" : "tag"}>
              {!s ? "Stopped" : s.stopping ? "Stopping" : `Running ${uptime(s.seconds)}`}
            </span>
            <button disabled={!!s} onClick={() => setForm({ old: p })}>Edit</button>
            <button disabled={!!s} onClick={() => {
              if (doomed !== p.name) return setDoomed(p.name);
              setDoomed("");
              save(config.projects.filter((x) => x !== p)).catch((e) => setFailed(String(e)));
            }}>{doomed === p.name ? "Sure?" : "Remove"}</button>
            <button onClick={() => setSelected(selected === p.name ? "" : p.name)}>Logs</button>
            <button disabled={s?.stopping} onClick={() => run(s ? "stop_project" : "start_project", p.name)}>
              {s ? "Stop" : "Start"}
            </button>
          </div>
        );
      })}
      {items.length === 0 && !config.error && <p>Nothing registered here yet.</p>}
      {items.some((p) => p.name === selected) && <LogPanel name={selected} lines={logs[selected] ?? []} />}
      {form && (
        <ProjectForm initial={form.old} category={category} onClose={() => setForm(null)}
          onSave={async (p) => {
            const all = form.old
              ? config.projects.map((x) => (x.name === form.old!.name ? p : x))
              : [...config.projects, p];
            await save(all);
            setForm(null);
          }} />
      )}
    </section>
  );
}
