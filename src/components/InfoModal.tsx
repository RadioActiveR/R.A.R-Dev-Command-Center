import type { Project } from "../projects";

export default function InfoModal({ project: p, onClose }: { project: Project; onClose: () => void }) {
  const rows = [
    ["Description", p.description],
    ["Specs", p.specs],
    ["Folder", p.cwd],
    ["Runs", `${p.command} ${p.args.join(" ")}`],
    ["Repository", p.repo],
    ["Ports", p.ports?.join(", ")],
  ];
  return (
    <div className="modal" role="dialog" aria-label={`Info about ${p.name}`}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="box">
        <h2>{p.name}</h2>
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value || "n/a"}</dd></div>
          ))}
        </dl>
        <div className="actions"><button onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
