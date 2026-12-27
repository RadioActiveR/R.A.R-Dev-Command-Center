import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Project } from "../projects";

const cache = new Map<string, Promise<string | null>>();

export default function ProjectIcon({ project: p }: { project: Project }) {
  const [src, setSrc] = useState<string | null>(null);
  const { icon = "", command, cwd, category } = p;

  useEffect(() => {
    let current = true;
    const key = [icon, command, cwd].join("|");
    if (!cache.has(key)) {
      cache.set(key, invoke<string | null>("project_icon", { icon, command, cwd }).catch(() => null));
    }
    cache.get(key)!.then((found) => current && setSrc(found));
    return () => { current = false; };
  }, [icon, command, cwd]);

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
