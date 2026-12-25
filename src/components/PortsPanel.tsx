import { openUrl } from "@tauri-apps/plugin-opener";
import type { Ports } from "../projects";

export default function PortsPanel({ ports }: { ports: Ports[] }) {
  return (
    <section className="box ports">
      <h2>Network &amp; Ports</h2>
      <div>
        {ports.map((p) => (
          <div className="port" key={p.name}>
            <span>{p.name}</span>
            {p.ports.length === 0 && <small>No listening ports</small>}
            {p.ports.map((n) => (
              <button key={n} title={`Open http://localhost:${n}`}
                onClick={() => openUrl(`http://localhost:${n}`).catch(console.error)}>:{n}</button>
            ))}
          </div>
        ))}
        {ports.length === 0 && <small>Start a project to see its ports.</small>}
      </div>
    </section>
  );
}
