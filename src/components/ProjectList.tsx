import type { Project } from "../projects";

export default function ProjectList({ items }: { items: Project[] }) {
  return (
    <section className="box">
      <h2>Project status</h2>
      <p className="note">Sample entries. Status, Start and Stop arrive with process control.</p>
      {items.map((p) => (
        <div className="row" key={p.name}>
          <span>{p.name}<small>{p.category}</small></span>
          <span className="tag">Not connected</span>
          <button disabled>Start</button>
        </div>
      ))}
      {items.length === 0 && <p>Nothing registered here yet.</p>}
    </section>
  );
}
