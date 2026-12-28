import { HEADERS } from "./Header";
import { DEFAULTS, type Settings } from "../hooks/useSettings";

export default function SettingsMenu({ settings, onChange, onClose }: {
  settings: Settings; onChange: (s: Settings) => void; onClose: () => void;
}) {
  return (
    <div className="modal" role="dialog" aria-label="Settings"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="box">
        <h2>Settings</h2>
        <label>
          System info refresh: {(settings.refresh / 1000).toFixed(1)} seconds
          <input type="range" min={200} max={2000} step={100} value={settings.refresh}
            onChange={(e) => onChange({ ...settings, refresh: Number(e.target.value) })} />
        </label>
        <label>
          Header style
          <select value={settings.header} onChange={(e) => onChange({ ...settings, header: Number(e.target.value) })}>
            {HEADERS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.logTime}
            onChange={(e) => onChange({ ...settings, logTime: e.target.checked })} />
          Time in logs
        </label>
        <div className="actions">
          <button onClick={() => onChange(DEFAULTS)}>Return to defaults</button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
