const PATHS = {
  logs: "M3 4h18v16H3zM7 9l3 3-3 3M13 15h4",
  folder: "M3 6h6l2 2h10v11H3z",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6",
  terminal: "M5 6l6 6-6 6M13 18h7",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
};

export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className={`glyph ${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
  );
}

export function Branch() {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 8v8M17 10c0 5-10 3-10 6" />
      <circle cx="7" cy="6" r="2" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="8" r="2" />
    </svg>
  );
}
