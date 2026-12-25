import { useState } from "react";
import type { ProjectsState } from "../hooks/useProjects";
import LogPanel from "./LogPanel";
import ProjectForm from "./ProjectForm";
import type { Project } from "../projects";

const uptime = (s: number) =>
  s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

export default function ProjectList({ state, category }: { state: ProjectsState; category?: string }) {
  const [tab, setTab] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ old?: Project } | null>(null);
  const [doomed, setDoomed] = useState("");
  const [saveError, setSaveError] = useState("");
  const { config, statuses, logs, failed, clearLogs, error, reload, run, save } = state;
  const items = config.projects.filter((p) => !category || p.category === category);
  const status = (name: string) => statuses.find((x) => x.name === name);
  const running = items.filter((p) => status(p.name)).length;
  const shown = items
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => Number(!!status(b.name)) - Number(!!status(a.name)));

  return (
    <div className="split">
      <section className="box">
        <div className="head">
          <h2>Projects: {running} of {items.length} running</h2>
          <input type="search" placeholder="Search" aria-label="Search projects" value={search}
            onChange={(e) => setSearch(e.target.value)} />
          <button disabled={!!config.error} onClick={() => setForm({})}>+ Add project</button>
        </div>
        {config.error && <p className="error" role="alert">projects.json: {config.error}</p>}
        {saveError && <p className="error" role="alert">{saveError}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="cards">
          {shown.map((p) => {
            const s = status(p.name);
            const bad = !s && failed[p.name];
            return (
              <article className={s ? "card on" : bad ? "card bad" : "card"} key={p.name}>
                <header>
                  <span>{p.name}<small>{p.category}</small></span>
                  <span className="tag">
                    {s ? (s.stopping ? "Stopping" : `● Running ${uptime(s.seconds)}`) : bad ? "⚠ Failed" : "○ Stopped"}
                  </span>
                </header>
                <small>{bad || `${p.command.split(/[\\/]/).pop()} ${p.args.join(" ")}`}</small>
                <footer>
                  <button className="primary" disabled={s?.stopping}
                    onClick={() => run(s ? "stop_project" : "start_project", p.name)}>
                    {s ? "■ Stop" : "▶ Start"}
                  </button>
                  <button onClick={() => setTab(p.name)}>Logs</button>
                  <button disabled={!!s} onClick={() => setForm({ old: p })}>Edit</button>
                  <button disabled={!!s} onClick={() => {
                    if (doomed !== p.name) return setDoomed(p.name);
                    setDoomed("");
                    save(config.projects.filter((x) => x !== p)).catch((e) => setSaveError(String(e)));
                  }}>{doomed === p.name ? "Sure?" : "Remove"}</button>
                </footer>
              </article>
            );
          })}
        </div>
        {items.length === 0 && !config.error && <p>Nothing registered here yet.</p>}
        <div className="actions">
          <button onClick={() => items.filter((p) => !status(p.name)).forEach((p) => run("start_project", p.name))}>▶ Start all</button>
          <button onClick={() => items.filter((p) => status(p.name)).forEach((p) => run("stop_project", p.name))}>■ Stop all</button>
          <button title={config.path} onClick={reload}>Reload</button>
        </div>
      </section>
      <LogPanel names={items.map((p) => p.name)} logs={logs} tab={tab} onTab={setTab} onClear={clearLogs} />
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
    </div>
  );
}
