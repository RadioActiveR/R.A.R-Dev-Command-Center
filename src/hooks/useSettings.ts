import { useEffect, useState } from "react";

export const DEFAULTS = { refresh: 500, header: 2 };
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
