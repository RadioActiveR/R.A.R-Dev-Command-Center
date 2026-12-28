import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { Buffer } from "../hooks/useProjects";

// Both themes share the background. They differ in text colors.
export const THEMES = {
  rdcc: {
    foreground: "#3dd68c", red: "#ff5c5c", green: "#3dd68c", yellow: "#f5c542", blue: "#4c9aff",
    magenta: "#b48cff", cyan: "#56d4dd", white: "#dbe3ff",
  },
  cmd: {
    foreground: "#cccccc", red: "#c50f1f", green: "#13a10e", yellow: "#c19c00", blue: "#3b78ff",
    magenta: "#881798", cyan: "#3a96dd", white: "#cccccc",
  },
};

// A view-only terminal, so spinners and progress bars redraw in place.
export default function LogTerminal({ raw, theme, size }: { raw?: Buffer; theme: keyof typeof THEMES; size: number }) {
  const box = useRef<HTMLDivElement>(null);
  const term = useRef<Terminal | null>(null);
  const fit = useRef(new FitAddon());
  const written = useRef(0);

  useEffect(() => {
    const t = new Terminal({
      disableStdin: true, convertEol: true, scrollback: 2000, fontFamily: "Consolas, monospace",
    });
    fit.current = new FitAddon();
    t.loadAddon(fit.current);
    t.open(box.current!);
    // Leave Ctrl+C to the browser so selected text can be copied.
    t.attachCustomKeyEventHandler((e) => !(e.ctrlKey && e.key.toLowerCase() === "c"));
    term.current = t;
    written.current = 0;
    const watch = new ResizeObserver(() => fit.current.fit());
    watch.observe(box.current!);
    return () => { watch.disconnect(); t.dispose(); };
  }, []);

  useEffect(() => {
    const t = term.current!;
    t.options.theme = { ...THEMES[theme], background: "#030511", cursor: "#030511" };
    t.options.fontSize = size;
    fit.current.fit();
  }, [theme, size]);

  useEffect(() => {
    const t = term.current!;
    const total = raw?.total ?? 0;
    if (total < written.current) {
      t.reset();
      written.current = 0;
    }
    const fresh = total - written.current;
    if (raw && fresh > 0) t.write(raw.text.slice(-fresh));
    written.current = total;
  });

  return <div className="term" ref={box} />;
}
