// Terminal control codes: colors, cursor moves, window titles
const CODES = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b./g;

// The plain text a line would leave behind, after any redraws over itself
export function plain(line: string) {
  const parts = line.replace(CODES, "").replace(/\r+$/, "").split("\r");
  return parts[parts.length - 1].replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "").trimEnd();
}
