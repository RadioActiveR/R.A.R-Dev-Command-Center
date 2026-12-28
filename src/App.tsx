import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import ShutdownModal from "./components/ShutdownModal";
import Header from "./components/Header";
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
    </div>
    </LogTime.Provider>
  );
}
