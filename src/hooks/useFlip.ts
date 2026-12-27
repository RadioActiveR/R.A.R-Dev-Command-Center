import { useLayoutEffect, useRef } from "react";

// Slides children marked with data-flip from their old position to their new one.
export function useFlip<T extends HTMLElement>() {
  const box = useRef<T>(null);
  const last = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
      const key = el.dataset.flip!;
      const now = { x: el.offsetLeft, y: el.offsetTop };
      const old = last.current.get(key);
      if (!still && old && (old.x !== now.x || old.y !== now.y)) {
        el.animate([{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px)` }, { transform: "none" }],
          { duration: 220, easing: "ease-out", id: "flip" });
      }
      last.current.set(key, now);
    });
  });
  return box;
}
