import { PAGES, type Page } from "../projects";

const ICONS: Record<Page | "Settings", string> = {
  Overview: "M3 11l9-8 9 8M5 10v10h14V10",
  Projects: "M3 6h6l2 2h10v11H3z",
  "Web apps": "M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18",
  Games: "M7 8h10a4 4 0 010 9l-3-2h-4l-3 2a4 4 0 010-9M8 10v4M6 12h4",
  Tools: "M14 6a4 4 0 005 5l-9 9-4-4 9-9",
  Settings: "M4 7h16M4 17h16M9 4v6M15 14v6",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export default function Sidebar({ page, onSelect, onSettings }: {
  page: Page; onSelect: (p: Page) => void; onSettings: () => void;
}) {
  return (
    <nav>
      {PAGES.map((p) => (
        <button key={p} aria-current={p === page ? "page" : undefined} onClick={() => onSelect(p)}>
          <Icon name={p} />{p}
        </button>
      ))}
      <button className="bottom" onClick={onSettings}><Icon name="Settings" />Settings</button>
    </nav>
  );
}
