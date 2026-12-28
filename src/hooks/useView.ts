import { useCallback, useEffect, useState, type RefObject } from "react";

export type View = { theme: "rdcc" | "cmd"; size: number };
const DEFAULT: View = { theme: "rdcc", size: 12 };

// Text theme and zoom, remembered separately for each key.
export function useView(key: string) {
  const [view, setView] = useState<View>(() => {
    try {
      return { ...DEFAULT, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
    } catch {
      return DEFAULT;
    }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(view)), [key, view]);
  const zoom = useCallback((by: number) =>
    setView((v) => ({ ...v, size: Math.min(24, Math.max(8, v.size + by)) })), []);
  const reset = () => setView((v) => ({ ...v, size: DEFAULT.size }));
  const toggle = () => setView((v) => ({ ...v, theme: v.theme === "cmd" ? "rdcc" : "cmd" }));
  return { view, zoom, reset, toggle };
}

// A touchpad pinch arrives as Ctrl + wheel. It zooms this box's text only.
export function usePinch(box: RefObject<HTMLElement | null>, zoom: (by: number) => void) {
  useEffect(() => {
    const el = box.current!;
    let travel = 0;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
      travel += e.deltaY;
      if (Math.abs(travel) >= 10) {
        zoom(travel < 0 ? 1 : -1);
        travel = 0;
      }
    };
    el.addEventListener("wheel", wheel, { passive: false, capture: true });
    return () => el.removeEventListener("wheel", wheel, { capture: true });
  }, [box, zoom]);
}
