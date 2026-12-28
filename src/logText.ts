// Terminal control codes: colors, cursor moves, window titles
const CODES = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b./g;

// The plain text a line would leave behind, after any redraws over itself
export function plain(line: string) {
  const parts = line.replace(CODES, "").replace(/\r+$/, "").split("\r");
  return parts[parts.length - 1].replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "").trimEnd();
}

const LEADING = /^(?:\x1b\[[0-9;?]*[ -/]*[@-~])*/;

// Puts the time before the first visible text of each line, and again after a
// redraw returns to the start of the line. atStart carries over between chunks.
export function stamp(chunk: string, time: string, atStart: boolean): [string, boolean] {
  let out = "";
  chunk.split(/(\r\n|\n|\r|\x1b\[1?G)/).forEach((part, i) => {
    if (i % 2) {
      out += part;
      atStart = true;
    } else if (atStart && plain(part)) {
      const lead = part.match(LEADING)![0];
      out += `${lead}[${time}] ${part.slice(lead.length)}`;
      atStart = false;
    } else {
      out += part;
    }
  });
  return [out, atStart];
}
