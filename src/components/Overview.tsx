import type { ProjectsState } from "../hooks/useProjects";
import Gauges, { type MetricsState } from "./Gauges";
import ProjectList from "./ProjectList";

export default function Overview({ projects, metrics }: { projects: ProjectsState; metrics: MetricsState }) {
  return (
    <>
      <Gauges metrics={metrics} />
      <ProjectList state={projects} />
    </>
  );
}
