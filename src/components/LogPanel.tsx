import { useContext, useEffect, useRef } from "react";
import { LogTime } from "../hooks/useSettings";
import { usePinch, useView } from "../hooks/useView";
import { ThemePill, ZoomButtons } from "./ViewControls";
import type { LogLine, Raw } from "../hooks/useProjects";
import LogTerminal, { THEMES } from "./LogTerminal";

export default function LogPanel({ names, logs, raw, tab, onTab, onClear }: {
  names: string[]; logs: LogLine[]; raw: Record<string, Raw>; tab: string;
  onTab: (t: string) => void; onClear: () => void;
}) {
  const control = useView("logView");
  const { view } = control;
  const time = useContext(LogTime);
  const body = useRef<HTMLDivElement>(null);
  const all = useRef<HTMLPreElement>(null);
  const active = names.includes(tab) ? tab : "";
  const lines = active ? [] : logs.filter((l) => names.includes(l.name));
  const options = ["", ...names];
  const step = (by: number) => onTab(options[(options.indexOf(active) + by + options.length) % options.length]);
  useEffect(() => {
    if (all.current) all.current.scrollTop = all.current.scrollHeight;
  }, [lines.length, active, view.size]);

  usePinch(body, control.zoom);

  return (
    <section className="box logs">
      <div className="head">
        <h2>Logs and events</h2>
        <ThemePill control={control} />
        <button onClick={onClear}>Clear all</button>
      </div>
      <div className="picker">
        <button aria-label="Previous log" onClick={() => step(-1)}>&lt;</button>
        <select aria-label="Show logs for" value={active} onChange={(e) => onTab(e.target.value)}>
          {options.map((n) => <option key={n} value={n}>{n || "All logs"}</option>)}
        </select>
        <button aria-label="Next log" onClick={() => step(1)}>&gt;</button>
        <ZoomButtons control={control} />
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
