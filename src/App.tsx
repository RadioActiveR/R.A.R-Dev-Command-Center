import { useState } from "react";
import Overview from "./components/Overview";
import ProjectList from "./components/ProjectList";
import Sidebar from "./components/Sidebar";
import { useProjects } from "./hooks/useProjects";
import type { Page } from "./projects";
import "./App.css";

export default function App() {
  const [page, setPage] = useState<Page>("Overview");
  const projects = useProjects();
  return (
    <div className="app">
      <Sidebar page={page} onSelect={setPage} />
      <main>
        {page === "Overview"
          ? <Overview projects={projects} />
          : <ProjectList key={page} state={projects} category={page} />}
      </main>
    </div>
  );
}
