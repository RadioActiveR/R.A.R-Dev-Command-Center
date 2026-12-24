export const PAGES = ["Overview", "Projects", "Web apps", "Games", "Tools"] as const;
export type Page = (typeof PAGES)[number];
export type Project = { name: string; category: Exclude<Page, "Overview"> };

// Placeholders until projects.json is loaded.
export const SAMPLES: Project[] = [
  { name: "STELLA", category: "Projects" },
  { name: "Symfony site", category: "Web apps" },
  { name: "ToneBox", category: "Web apps" },
];
