import { PAGES, type Page } from "../projects";

export default function Sidebar({ page, onSelect, onSettings }: {
  page: Page; onSelect: (p: Page) => void; onSettings: () => void;
}) {
  return (
    <nav>
      <h1><span aria-hidden="true">☢&#xFE0E;</span> RDCC</h1>
      {PAGES.map((p) => (
        <button key={p} aria-current={p === page ? "page" : undefined} onClick={() => onSelect(p)}>{p}</button>
      ))}
      <button className="bottom" onClick={onSettings}>Settings</button>
    </nav>
  );
}
