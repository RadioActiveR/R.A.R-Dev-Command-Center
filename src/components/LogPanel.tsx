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
  return (
    <section className="box logs">
      <div className="head">
        <h2>Logs and events</h2>
        <button onClick={onClear}>Clear all</button>
      </div>
      <div className="tabs">
        {["", ...names].map((n) => (
          <button key={n} aria-pressed={n === active} onClick={() => onTab(n)}>{n || "All logs"}</button>
        ))}
      </div>
      <pre ref={box}>
        {lines.map((l) => `[${l.time}] ${active ? "" : `${l.name}: `}${l.line}`).join("\n") || "No output yet."}
      </pre>
    </section>
  );
}
