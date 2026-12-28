import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Status } from "../projects";

export default function ShutdownModal({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function shutDown() {
    setBusy(true);
    setError("");
    try {
      const running = () => invoke<Status[]>("get_statuses");
      for (const s of await running()) await invoke("stop_project", { name: s.name });
      for (let i = 0; i < 60 && (await running()).length; i++) await new Promise((done) => setTimeout(done, 500));
      const left = await running();
      if (left.length) throw `Still running: ${left.map((s) => s.name).join(", ")}`;
      await invoke("quit");
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  }

  return (
    <div className="modal" role="dialog" aria-label="Shut down RDCC"
      onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="box">
        <h2>Shut down RDCC?</h2>
        <p>Running projects are stopped first, and open terminals close. Your laptop stays on.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button disabled={busy} onClick={onClose}>Cancel</button>
          <button disabled={busy} onClick={shutDown}>{busy ? "Shutting down…" : "Shut down"}</button>
        </div>
      </div>
    </div>
  );
}
