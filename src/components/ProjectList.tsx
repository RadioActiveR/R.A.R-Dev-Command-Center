import { useContext, useState } from "react";
import { OpenTerminal } from "../hooks/useTerminal";
import type { ProjectsState } from "../hooks/useProjects";
import { invoke } from "@tauri-apps/api/core";
import { useFlip } from "../hooks/useFlip";
import Icon, { Branch } from "./Icons";
import ProjectIcon, { refreshIcons } from "./ProjectIcon";
import LogPanel from "./LogPanel";
import PortsPanel from "./PortsPanel";
import InfoModal from "./InfoModal";
import GitModal from "./GitModal";
import ProjectForm from "./ProjectForm";
import type { Project } from "../projects";

const isCode = (p: Project) => p.command === "npm.cmd" || p.command === "python";
const uptime = (s: number) =>
  s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

export default function ProjectList({ state, category }: { state: ProjectsState; category?: string }) {
  const [tab, setTab] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ old?: Project; detect?: boolean } | null>(null);
  const [dragged, setDragged] = useState("");
  const [order, setOrder] = useState<string[] | null>(null);
  const cards = useFlip<HTMLDivElement>();
  const openTerminal = useContext(OpenTerminal);
  const [doomed, setDoomed] = useState("");
  const [info, setInfo] = useState("");
  const [gitFor, setGitFor] = useState("");
  const [saveError, setSaveError] = useState("");
  const { config, statuses, logs, failed, clearLogs, raw, ports, error, reload, run, save } = state;
  // Without a category this is the Overview: favorites, plus anything running.
  const items = config.projects.filter((p) =>
    category ? p.category === category : p.favorite || statuses.some((s) => s.name === p.name));
  const status = (name: string) => statuses.find((x) => x.name === name);
  const running = items.filter((p) => status(p.name)).length;
  const shown = items
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    // Category pages keep the file order. Overview has its own order for favorites.
    .sort((a, b) => category ? 0
      : Number(!!b.favorite) - Number(!!a.favorite) || (a.fav_order ?? 0) - (b.fav_order ?? 0));
  if (order) shown.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  const canDrag = (p: Project) => !search && (!!category || !!p.favorite);

  // Move the dragged card to the target's place so the others slide aside.
  function hover(target: Project, el: HTMLElement) {
    if (!dragged || dragged === target.name || !canDrag(target) || el.getAnimations().some((x) => x.id === "flip")) return;
    const names = shown.map((p) => p.name);
    const from = names.indexOf(dragged);
    const to = names.indexOf(target.name);
    if (from < 0 || to < 0) return;
    names.splice(to, 0, ...names.splice(from, 1));
    setOrder(names);
  }

  async function finish(cancelled: boolean) {
    setDragged("");
    if (order && !cancelled) {
      const rank = (p: Project) => order.indexOf(p.name);
      // On a category page, only that category's slots in the file are refilled.
      const queue = config.projects.filter((p) => rank(p) >= 0).sort((a, b) => rank(a) - rank(b));
      const next = category
        ? config.projects.map((p) => (rank(p) >= 0 ? queue.shift()! : p))
        : config.projects.map((p) => (p.favorite ? { ...p, fav_order: rank(p) } : p));
      await save(next).catch((e) => setSaveError(String(e)));
    }
    setOrder(null);
  }

  return (
    <div className="split">
      <section className="box projects">
        <div className="head">
          <h2>{category ?? "Active & Favorite Projects"} <small>{running} of {items.length} running</small></h2>
          <input type="search" placeholder="Search" aria-label="Search projects" value={search}
            onChange={(e) => setSearch(e.target.value)} />
          {category && <button disabled={!!config.error} onClick={() => setForm({})}>+ Add project</button>}
        </div>
        {config.error && <p className="error" role="alert">projects.json: {config.error}</p>}
        {saveError && <p className="error" role="alert">{saveError}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="cards" ref={cards} onDragOver={(e) => dragged && e.preventDefault()} onDrop={(e) => e.preventDefault()}>
          {shown.map((p) => {
            const s = status(p.name);
            const bad = !s && failed[p.name];
            return (
              <article className={`card${s ? " on" : bad ? " bad" : ""}${dragged === p.name ? " dragging" : ""}`} key={p.name}
                draggable={canDrag(p)}
                onDragStart={(e) => { e.dataTransfer.setData("text/plain", p.name); setDragged(p.name); }}
                data-flip={p.name}
                onDragOver={(e) => hover(p, e.currentTarget)}
                onDragEnd={(e) => finish(e.dataTransfer.dropEffect === "none")}>
                <header>
                  <ProjectIcon project={p} />
                  <span className="title">{p.name}<small>{p.category}</small></span>
                  <button className="star" aria-pressed={!!p.favorite} aria-label={`Favorite ${p.name}`} title="Favorite"
                    onClick={() => save(config.projects.map((x) => (x === p ? {
                      ...p, favorite: !p.favorite,
                      fav_order: Math.max(0, ...config.projects.map((y) => y.fav_order ?? 0)) + 1,
                    } : x)))
                      .catch((e) => setSaveError(String(e)))}>{p.favorite ? "★" : "☆"}</button>
                  {!p.hide_status && <span className="tag">
                    {s ? (s.stopping ? "Stopping" : `● Running ${uptime(s.seconds)}`) : bad ? "⚠ Failed" : "○ Stopped"}
                  </span>}
                </header>
                <small>{bad || [p.command, ...p.args].map((part) => part.split(/[\\/]/).pop()).join(" ")}</small>
                <footer>
                  {(s || !p.hide_start) && (
                    <button className="primary" disabled={s?.stopping}
                      onClick={() => run(s ? "stop_project" : "start_project", p.name)}>
                      {s ? "■ Stop" : "▶ Start"}
                    </button>
                  )}
                  {!p.hide_info && (
                    <button className="round" aria-label={`Info about ${p.name}`} title="Info" onClick={() => setInfo(p.name)}>
                      <i>i</i>
                    </button>
                  )}
                  {!p.hide_logs && (
                    <button className="round" aria-label={`Logs of ${p.name}`} title="Logs" onClick={() => setTab(p.name)}>
                      <Icon name="logs" />
                    </button>
                  )}
                  {p.cwd && !p.hide_folder && (
                    <button className="round" aria-label={`Open folder of ${p.name}`} title="Open folder"
                      onClick={() => invoke("open_folder", { path: p.cwd }).catch((e) => setSaveError(String(e)))}>
                      <Icon name="folder" />
                    </button>
                  )}
                  {p.cwd && isCode(p) && !p.hide_code && (
                    <button className="round" aria-label={`Open ${p.name} in VS Code`} title="Open in VS Code"
                      onClick={() => invoke("open_code", { path: p.cwd }).catch((e) => setSaveError(String(e)))}>
                      <Icon name="code" />
                    </button>
                  )}
                  {p.cwd && isCode(p) && !p.hide_terminal && (
                    <button className="round" aria-label={`Terminal for ${p.name}`} title="Terminal"
                      onClick={() => openTerminal(p.name, p.cwd)}>
                      <Icon name="terminal" />
                    </button>
                  )}
                  {p.git && isCode(p) && (
                    <button className="round" aria-label={`Git for ${p.name}`} title="Git" onClick={() => setGitFor(p.name)}>
                      <Branch />
                    </button>
                  )}
                  <button className="round" aria-label={`Edit ${p.name}`} title="Edit and options"
                    onClick={() => setForm({ old: p })}>
                    <Icon name="more" />
                  </button>
                  {!p.hide_remove && (
                    <button className={doomed === p.name ? "" : "round"} disabled={!!s}
                      aria-label={`Remove ${p.name}`} title="Remove from RDCC" onClick={() => {
                        if (doomed !== p.name) return setDoomed(p.name);
                        setDoomed("");
                        save(config.projects.filter((x) => x !== p)).catch((e) => setSaveError(String(e)));
                      }}>
                      {doomed === p.name ? "Sure?" : <Icon name="trash" />}
                    </button>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
        {items.length === 0 && !config.error && <p>{category ? "Nothing registered here yet." : "Star a project on its page to see it here."}</p>}
        <div className="actions">
          <button onClick={() => shown.filter((p) => !status(p.name) && !p.hide_start).forEach((p) => run("start_project", p.name))}>▶ Start all</button>
          <button onClick={() => items.filter((p) => status(p.name)).forEach((p) => run("stop_project", p.name))}>■ Stop all</button>
          <button title={config.path} onClick={() => { reload(); refreshIcons(); }}>Reload</button>
        </div>
      </section>
      <div className="side">
        <LogPanel names={config.projects.map((p) => p.name)} logs={logs} raw={raw} tab={tab} onTab={setTab} onClear={clearLogs} />
        <PortsPanel projects={config.projects} statuses={statuses} scan={ports} />
      </div>
      {form && (
        <ProjectForm key={form.old?.name ?? ""} initial={form.old} category={category}
          running={!!form.old && !!status(form.old.name)} autoDetect={!!form.detect} onClose={() => setForm(null)}
          onSave={async (p, detect) => {
            const next = { ...config.projects.find((x) => x.name === form.old?.name), ...p };
            const all = form.old
              ? config.projects.map((x) => (x.name === form.old!.name ? p : x))
              : [...config.projects, next];
            await save(all.map((x) => (x === p ? next : x)));
            if (detect) setForm({ old: next, detect: true });
            setForm(null);
          }} />
      )}
      {config.projects.filter((p) => p.name === info).map((p) => (
        <InfoModal key={p.name} project={p} onClose={() => setInfo("")} />
      ))}
      {config.projects.filter((p) => p.name === gitFor).map((p) => (
        <GitModal key={p.name} project={p} onClose={() => setGitFor("")}
          onRepo={(repo) => save(config.projects.map((x) => (x.name === p.name ? { ...x, repo } : x)))} />
      ))}
    </div>
  );
}
