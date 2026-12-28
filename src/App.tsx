import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import ShutdownModal from "./components/ShutdownModal";
import Header from "./components/Header";
import TerminalWindow, { type Session } from "./components/TerminalWindow";
import { OpenTerminal } from "./hooks/useTerminal";
import SettingsMenu from "./components/SettingsMenu";
import { LogTime, useSettings } from "./hooks/useSettings";
import SystemPage from "./components/SystemPage";
import { useMetrics } from "./hooks/useMetrics";
import Overview from "./components/Overview";
import ProjectList from "./components/ProjectList";
import Sidebar from "./components/Sidebar";
import { useProjects } from "./hooks/useProjects";
import type { Page } from "./projects";
import "./App.css";

export default function App() {
  const [page, setPage] = useState<Page>("Overview");
  const projects = useProjects();
  const [settings, setSettings] = useSettings();
  const metrics = useMetrics(settings.refresh);
  const [terminals, setTerminals] = useState<Session[]>([]);
  const [shownTerm, setShownTerm] = useState(0);
  // One terminal per folder: asking again brings the same one back.
  const openTerminal = (title: string, cwd: string) => {
    const old = terminals.find((t) => t.cwd === cwd);
    const id = old?.id ?? Date.now();
    if (!old) setTerminals([...terminals, { id, title, cwd }]);
    setShownTerm(id);
  };
  const [menu, setMenu] = useState(false);
  const [closing, setClosing] = useState(false);
  const [version, setVersion] = useState("");
  useEffect(() => {
    getVersion().then(setVersion).catch(console.error);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "F11") return;
      e.preventDefault();
      invoke("toggle_fullscreen").catch(console.error);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <LogTime.Provider value={settings.logTime}>
    <OpenTerminal.Provider value={openTerminal}>
    <div className="app">
      <Header style={settings.header} version={version} />
      <Sidebar page={page} onSelect={setPage} onSettings={() => setMenu(true)}
        onShutdown={() => setClosing(true)} onFullscreen={() => invoke("toggle_fullscreen").catch(console.error)} />
      {closing && <ShutdownModal onClose={() => setClosing(false)} />}
      <main>
        <div className="page" key={page}>
        {page === "System" ? <SystemPage metrics={metrics} />
          : page === "Overview"
          ? <Overview projects={projects} metrics={metrics} />
          : <ProjectList key={page} state={projects} category={page} />}
        </div>
      </main>
      {menu && <SettingsMenu settings={settings} onChange={setSettings} onClose={() => setMenu(false)} />}
      {terminals.map((t) => (
        <TerminalWindow key={t.id} session={t} settings={settings} hidden={t.id !== shownTerm}
          onMinimize={() => setShownTerm(0)}
          onClose={() => { setTerminals((all) => all.filter((x) => x.id !== t.id)); setShownTerm(0); }} />
      ))}
      <div className="dock">
        {terminals.filter((t) => t.id !== shownTerm).map((t) => (
          <button key={t.id} onClick={() => setShownTerm(t.id)}>&gt;_ {t.title}</button>
        ))}
      </div>
    </div>
    </OpenTerminal.Provider>
    </LogTime.Provider>
  );
}
