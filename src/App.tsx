import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import SettingsMenu from "./components/SettingsMenu";
import { useSettings } from "./hooks/useSettings";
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
  const [menu, setMenu] = useState(false);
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
    <div className="app">
      <Sidebar page={page} onSelect={setPage} onSettings={() => setMenu(true)} />
      <main>
        {page === "Overview"
          ? <Overview projects={projects} refresh={settings.refresh} />
          : <ProjectList key={page} state={projects} category={page} />}
      </main>
      {menu && <SettingsMenu settings={settings} onChange={setSettings} onClose={() => setMenu(false)} />}
    </div>
  );
}
