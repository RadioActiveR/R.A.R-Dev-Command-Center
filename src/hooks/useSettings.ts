import { createContext, useEffect, useState } from "react";

export const DEFAULTS = {
  refresh: 500, header: 2, logTime: true,
  shell: "cmd" as "cmd" | "powershell", termTime: true, termColor: "#3dd68c",
  cursor: "block" as "block" | "underline" | "bar", blink: true,
};
// Lets the log panel read this setting from deep inside the page.
export const LogTime = createContext(true);
export type Settings = typeof DEFAULTS;

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("settings") ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load);
  useEffect(() => localStorage.setItem("settings", JSON.stringify(settings)), [settings]);
  return [settings, setSettings] as const;
}
