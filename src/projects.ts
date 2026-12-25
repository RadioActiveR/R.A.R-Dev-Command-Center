export const PAGES = ["Overview", "Projects", "Web apps", "Games", "Tools"] as const;
export type Page = (typeof PAGES)[number];
export type Project = { name: string; category: string; cwd: string; command: string; args: string[]; favorite?: boolean };
export type Ports = { name: string; ports: number[] };
export type Status = { name: string; seconds: number; stopping: boolean };
