import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Project } from "../projects";

const cache = new Map<string, Promise<string | null>>();

const keyOf = (p: Project) => [p.icon ?? "", p.command, p.cwd].join("|");

// Forget remembered icons (one project's, or all) and read them again.
export function refreshIcons(project?: Project) {
  if (project) cache.delete(keyOf(project));
  else cache.clear();
  window.dispatchEvent(new Event("icons"));
}

export default function ProjectIcon({ project: p }: { project: Project }) {
  const [src, setSrc] = useState<string | null>(null);
  const { icon = "", command, cwd, category } = p;

  const [round, setRound] = useState(0);
  useEffect(() => {
    const again = () => setRound((n) => n + 1);
    window.addEventListener("icons", again);
    return () => window.removeEventListener("icons", again);
  }, []);

  useEffect(() => {
    let current = true;
    const key = keyOf(p);
    if (!cache.has(key)) {
      cache.set(key, invoke<string | null>("project_icon", { icon, command, cwd }).catch(() => null));
    }
    cache.get(key)!.then((found) => current && setSrc(found));
    return () => { current = false; };
  }, [icon, command, cwd, round]);

  if (src) return <img className="picon" src={src} alt="" draggable={false} onError={() => setSrc(null)} />;
  return (
    <svg className="picon folder-default" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M3 14a5 5 0 015-5h16l6 7h26a5 5 0 015 5v29a5 5 0 01-5 5H8a5 5 0 01-5-5z" />
      <text x="32" y="33" className="letters">RDCC</text>
      <rect x="8" y="38" width="48" height="12" rx="6" />
      <text x="32" y="47" className="kind">{category}</text>
    </svg>
  );
}
