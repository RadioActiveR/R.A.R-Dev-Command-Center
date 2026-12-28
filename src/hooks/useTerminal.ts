import { createContext } from "react";

// Opens (or brings back) a terminal. An empty folder means the user folder.
export const OpenTerminal = createContext<(title: string, cwd: string) => void>(() => {});
