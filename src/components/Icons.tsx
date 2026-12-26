const PATHS = {
  info: "M12 3a9 9 0 100 18 9 9 0 000-18M12 11v6M12 7.5v.5",
  logs: "M3 4h18v16H3zM7 9l3 3-3 3M13 15h4",
  folder: "M3 6h6l2 2h10v11H3z",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
};

export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className={`glyph ${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
  );
}

// A solid white badge with a Git branch cut out of it
export function BranchBadge() {
  return (
    <svg className="glyph badge" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="disc" cx="12" cy="12" r="11" />
      <path d="M9 7v10M15 9c0 4-6 3-6 6" />
      <circle cx="9" cy="7" r="1.4" /><circle cx="9" cy="17" r="1.4" /><circle cx="15" cy="9" r="1.4" />
    </svg>
  );
}
