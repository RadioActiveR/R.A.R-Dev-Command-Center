import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { Settings } from "../hooks/useSettings";
import { usePinch, useView } from "../hooks/useView";
import { THEMES } from "./LogTerminal";
import { ThemePill, ZoomButtons } from "./ViewControls";

export type Session = { id: number; title: string; cwd: string };

export default function TerminalWindow({ session, settings, hidden, onMinimize, onClose }: {
  session: Session; settings: Settings; hidden: boolean; onMinimize: () => void; onClose: () => void;
}) {
  const control = useView("termView");
  const { view } = control;
  const box = useRef<HTMLDivElement>(null);
  const term = useRef<Terminal | null>(null);
  const fit = useRef(new FitAddon());
  const [sure, setSure] = useState(false);
  usePinch(box, control.zoom);

  const refit = () => { if (box.current?.clientWidth) fit.current.fit(); };

  useEffect(() => {
    const { id, cwd } = session;
    const holder = box.current!;
    const t = new Terminal({ scrollback: 5000, fontFamily: "Consolas, monospace", fontSize: view.size });
    fit.current = new FitAddon();
    t.loadAddon(fit.current);
    t.open(box.current!);
    term.current = t;
    refit();
    const fail = (e: unknown) => t.write(`\r\n${e}\r\n`);
    // Ctrl+C copies when text is selected, otherwise it interrupts. Ctrl+V pastes.
    t.attachCustomKeyEventHandler((e) => {
      const key = e.key.toLowerCase();
      return !(e.ctrlKey && (key === "v" || (key === "c" && t.hasSelection())));
    });
    t.onData((data) => { invoke("term_write", { id, data }).catch(fail); });
    t.onResize(({ cols, rows }) => { invoke("term_resize", { id, cols, rows }).catch(fail); });
    let gone = false;
    // Listen first, so nothing the shell prints at start is missed.
    const listening = Promise.all([
      listen<{ id: number; data: string }>("term", ({ payload }) => payload.id === id && t.write(payload.data)),
      listen<number>("term-exit", ({ payload }) => payload === id && t.write("\r\n[Terminal ended]\r\n")),
    ]);
    listening.then(() => {
      if (gone) return;
      invoke("term_open", { id, cwd, shell: settings.shell, time: settings.termTime, cols: t.cols, rows: t.rows })
        .catch(fail);
    });
    const watch = new ResizeObserver(refit);
    watch.observe(box.current!);
    return () => {
      gone = true;
      watch.disconnect();
      listening.then((offs) => offs.forEach((off) => off()));
      invoke("term_close", { id }).catch(console.error);
      // When closing, keep the text a moment so the closing animation can copy it.
      if (holder.isConnected) t.dispose();
      else setTimeout(() => t.dispose(), 200);
    };
  }, []);

  useEffect(() => {
    const t = term.current!;
    const colors = view.theme === "cmd" ? THEMES.cmd : { ...THEMES.rdcc, foreground: settings.termColor };
    t.options.theme = { ...colors, background: "#030511", cursor: colors.foreground };
    t.options.fontSize = view.size;
    t.options.cursorStyle = settings.cursor;
    t.options.cursorBlink = settings.blink;
    refit();
    if (!hidden) t.focus();
  }, [view, settings, hidden]);

  return (
    <div className="modal" role="dialog" aria-label={`Terminal: ${session.title}`} style={hidden ? { display: "none" } : undefined}
      onPointerDown={(e) => e.target === e.currentTarget && onMinimize()}>
      <div className="box termwin">
        <div className="head">
          <h2>{session.title} <small>{session.cwd || "User folder"}</small></h2>
          <ThemePill control={control} />
          <ZoomButtons control={control} />
          <button onClick={onMinimize}>Minimize</button>
          <button onClick={() => (sure ? onClose() : setSure(true))} onBlur={() => setSure(false)}>
            {sure ? "Sure?" : "Close"}
          </button>
        </div>
        <div className="term" ref={box} />
      </div>
    </div>
  );
}
