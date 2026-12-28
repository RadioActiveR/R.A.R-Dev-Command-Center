import { useContext, useEffect, useRef, useState } from "react";
import { LogTime } from "../hooks/useSettings";
import type { LogLine, Raw } from "../hooks/useProjects";
import LogTerminal, { THEMES } from "./LogTerminal";

type View = { theme: keyof typeof THEMES; size: number };
const DEFAULT_SIZE = 12;
const clamp = (size: number) => Math.min(24, Math.max(8, size));

function loadView(): View {
  try {
    return { theme: "rdcc", size: DEFAULT_SIZE, ...JSON.parse(localStorage.getItem("logView") ?? "{}") };
  } catch {
    return { theme: "rdcc", size: DEFAULT_SIZE };
  }
}

export default function LogPanel({ names, logs, raw, tab, onTab, onClear }: {
  names: string[]; logs: LogLine[]; raw: Record<string, Raw>; tab: string;
  onTab: (t: string) => void; onClear: () => void;
}) {
  const [view, setView] = useState(loadView);
  const time = useContext(LogTime);
  const body = useRef<HTMLDivElement>(null);
  const all = useRef<HTMLPreElement>(null);
  const active = names.includes(tab) ? tab : "";
  const lines = active ? [] : logs.filter((l) => names.includes(l.name));
  const options = ["", ...names];
  const step = (by: number) => onTab(options[(options.indexOf(active) + by + options.length) % options.length]);
  const zoom = (by: number) => setView((v) => ({ ...v, size: clamp(v.size + by) }));

  useEffect(() => localStorage.setItem("logView", JSON.stringify(view)), [view]);
  useEffect(() => {
    if (all.current) all.current.scrollTop = all.current.scrollHeight;
  }, [lines.length, active, view.size]);

  // A touchpad pinch arrives as Ctrl + wheel. It zooms the log text only.
  useEffect(() => {
    let travel = 0;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
      travel += e.deltaY;
      if (Math.abs(travel) >= 10) {
        zoom(travel < 0 ? 1 : -1);
        travel = 0;
      }
    };
    const el = body.current!;
    el.addEventListener("wheel", wheel, { passive: false, capture: true });
    return () => el.removeEventListener("wheel", wheel, { capture: true });
  }, []);

  return (
    <section className="box logs">
      <div className="head">
        <h2>Logs and events</h2>
        <button role="switch" aria-checked={view.theme === "cmd"} className="theme" title="Text colors"
          onClick={() => setView({ ...view, theme: view.theme === "cmd" ? "rdcc" : "cmd" })}>
          RDCC <i /> CMD
        </button>
        <button onClick={onClear}>Clear all</button>
      </div>
      <div className="picker">
        <button aria-label="Previous log" onClick={() => step(-1)}>&lt;</button>
        <select aria-label="Show logs for" value={active} onChange={(e) => onTab(e.target.value)}>
          {options.map((n) => <option key={n} value={n}>{n || "All logs"}</option>)}
        </select>
        <button aria-label="Next log" onClick={() => step(1)}>&gt;</button>
        <button aria-label="Zoom out" title="Zoom out" onClick={() => zoom(-1)}>−</button>
        <button aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1)}>+</button>
        <button aria-label="Reset zoom" title="Reset zoom" onClick={() => setView({ ...view, size: DEFAULT_SIZE })}>↺</button>
      </div>
      <div className="output" ref={body}>
        {active ? (
          <LogTerminal key={`${active}:${time}`} raw={time ? raw[active]?.timed : raw[active]} theme={view.theme} size={view.size} />
        ) : (
          <pre ref={all} style={{ fontSize: view.size, color: THEMES[view.theme].foreground }}>
            {lines.map((l) => `${time ? `[${l.time}] ` : ""}${l.name}: ${l.line}`).join("\n") || "No output yet."}
          </pre>
        )}
      </div>
    </section>
  );
}
