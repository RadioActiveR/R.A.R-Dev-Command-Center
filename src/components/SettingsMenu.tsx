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
        <h3>Terminal</h3>
        <label>Shell (RDCC Terminals)
          <select value={settings.shell} onChange={(e) => onChange({ ...settings, shell: e.target.value as Settings["shell"] })}>
            <option value="cmd">Command Prompt</option>
            <option value="powershell">PowerShell</option>
          </select>
        </label>
        <label>Text Color (RDCC Theme)
          <select value={settings.termColor} onChange={(e) => onChange({ ...settings, termColor: e.target.value })}>
            <option value="#3dd68c">Hacker green</option>
            <option value="#4c9aff">Tech blue</option>
            <option value="#f5c542">Nuclear amber</option>
            <option value="#dbe3ff">White</option>
          </select>
        </label>
        <label>Cursor
          <select value={settings.cursor} onChange={(e) => onChange({ ...settings, cursor: e.target.value as Settings["cursor"] })}>
            <option value="block">Block</option>
            <option value="underline">Underline</option>
            <option value="bar">Bar</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.blink} onChange={(e) => onChange({ ...settings, blink: e.target.checked })} />
          Blinking cursor
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.termTime} onChange={(e) => onChange({ ...settings, termTime: e.target.checked })} />
          Enable Terminal Timestamps
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.logTime}
            onChange={(e) => onChange({ ...settings, logTime: e.target.checked })} />
          Enable Logs Timestamps
        </label>
        <div className="actions">
          <button onClick={() => onChange(DEFAULTS)}>Return to defaults</button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
