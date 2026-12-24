import { useState } from "react";
import Overview from "./components/Overview";
import ProjectList from "./components/ProjectList";
import Sidebar from "./components/Sidebar";
import { SAMPLES, type Page } from "./projects";
import "./App.css";

export default function App() {
  const [page, setPage] = useState<Page>("Overview");
  return (
    <div className="app">
      <Sidebar page={page} onSelect={setPage} />
      <main>
        {page === "Overview" ? <Overview /> : <ProjectList items={SAMPLES.filter((p) => p.category === page)} />}
      </main>
    </div>
  );
}
