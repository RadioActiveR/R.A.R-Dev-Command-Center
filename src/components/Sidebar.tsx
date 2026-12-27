import { useLayoutEffect, useRef } from "react";
import { PAGES, type Page } from "../projects";

const ICONS: Record<Page | "Settings" | "Shutdown" | "Fullscreen", string> = {
  Overview: "M3 11l9-8 9 8M5 10v10h14V10",
  System: "M3 12h4l3-8 4 16 3-8h4",
  Projects: "M3 6h6l2 2h10v11H3z",
  "Web apps": "M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c7 4 7 14 0 18-7-4-7-14 0-18",
  Games: "M7 8h10a4 4 0 010 9l-3-2h-4l-3 2a4 4 0 010-9M8 10v4M6 12h4",
  Tools: "M14.5 5.5a5 5 0 00-6 6L3 17v4h4l5.5-5.5a5 5 0 006-6L15 13l-4-4z",
  Shutdown: "M12 3v9M7 6a8 8 0 1010 0",
  Fullscreen: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  Settings: "M10.3 2h3.4l.5 2.6 1.7.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.7 2.3.5v3.4l-2.3.5-.7 1.7 1.5 2.2-2.4 2.4-2.2-1.5-1.7.7-.5 2.5h-3.4l-.5-2.5-1.7-.7-2.2 1.5-2.4-2.4 1.5-2.2-.7-1.7L2 13.7v-3.4l2.3-.5.7-1.7-1.5-2.2 2.4-2.4 2.2 1.5 1.7-.7zM12 9a3 3 0 100 6 3 3 0 000-6",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export default function Sidebar({ page, onSelect, onSettings, onShutdown, onFullscreen }: {
  page: Page; onSelect: (p: Page) => void; onSettings: () => void; onShutdown: () => void; onFullscreen: () => void;
}) {
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const current = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (!current || !pill.current) return;
    pill.current.style.height = `${current.offsetHeight}px`;
    pill.current.style.transform = `translateY(${current.offsetTop}px)`;
  }, [page]);
  return (
    <nav ref={nav}>
      <span className="pill" ref={pill} aria-hidden="true" />
      {PAGES.map((p) => (
        <button key={p} aria-current={p === page ? "page" : undefined} onClick={() => onSelect(p)}>
          <Icon name={p} />{p}
        </button>
      ))}
      <button className="bottom" onClick={onSettings}><Icon name="Settings" />Settings</button>
      <button className="small" onClick={onFullscreen} title="F11"><Icon name="Fullscreen" />Fullscreen</button>
      <button className="small" onClick={onShutdown}><Icon name="Shutdown" />Shutdown</button>
    </nav>
  );
}
