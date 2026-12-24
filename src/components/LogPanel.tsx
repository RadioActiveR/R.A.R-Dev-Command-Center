import { useEffect, useRef } from "react";

export default function LogPanel({ name, lines }: { name: string; lines: string[] }) {
  const box = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines]);
  return <pre ref={box} aria-label={`${name} logs`}>{lines.join("\n") || "No output yet."}</pre>;
}
