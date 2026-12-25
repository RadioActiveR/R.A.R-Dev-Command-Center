export const PAGES = ["Overview", "Projects", "Web apps", "Games", "Tools"] as const;
export type Page = (typeof PAGES)[number];
export type Project = { name: string; category: string; cwd: string; command: string; args: string[]; favorite?: boolean;
  git?: boolean; repo?: string; description?: string; specs?: string; ports?: number[] };
export type Ports = { name: string; ports: number[] };
export type Scan = { running: Ports[]; busy: number[] };
export type Status = { name: string; seconds: number; stopping: boolean };
