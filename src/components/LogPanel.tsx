import { useEffect, useRef } from "react";
import type { LogLine } from "../hooks/useProjects";

export default function LogPanel({ names, logs, tab, onTab, onClear }: {
  names: string[]; logs: LogLine[]; tab: string; onTab: (t: string) => void; onClear: () => void;
}) {
  const box = useRef<HTMLPreElement>(null);
  const active = names.includes(tab) ? tab : "";
  const lines = logs.filter((l) => (active ? l.name === active : names.includes(l.name)));
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines.length, active]);
  const options = ["", ...names];
  const step = (by: number) => onTab(options[(options.indexOf(active) + by + options.length) % options.length]);
  return (
    <section className="box logs">
      <div className="head">
        <h2>Logs and events</h2>
        <button onClick={onClear}>Clear all</button>
      </div>
      <div className="picker">
        <button aria-label="Previous log" onClick={() => step(-1)}>&lt;</button>
        <select aria-label="Show logs for" value={active} onChange={(e) => onTab(e.target.value)}>
          {options.map((n) => <option key={n} value={n}>{n || "All logs"}</option>)}
        </select>
        <button aria-label="Next log" onClick={() => step(1)}>&gt;</button>
      </div>
      <pre ref={box}>
        {lines.map((l) => `[${l.time}] ${active ? "" : `${l.name}: `}${l.line}`).join("\n") || "No output yet."}
      </pre>
    </section>
  );
}
