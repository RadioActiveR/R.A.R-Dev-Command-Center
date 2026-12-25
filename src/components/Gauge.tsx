import type { ReactNode } from "react";

export default function Gauge({ label, color, value, points, children }: {
  label: string; color: string; value: number | null; points: number[]; children: ReactNode;
}) {
  const line = points.map((p, i) => `${(i + 120 - points.length) * (200 / 119)},${38 - p * 0.36}`).join(" ");
  const tone = value != null && value > 90 ? "var(--bad)" : color;
  return (
    <section className="box gauge" style={{ "--c": tone } as React.CSSProperties}>
      <div className="dial">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="27" />
          <circle cx="32" cy="32" r="27" className="arc" pathLength="100"
            strokeDasharray={`${value ?? 0} 100`} opacity={value ? 1 : 0} />
        </svg>
        <div>
          <span>{label}</span>
          <strong>{value == null ? "n/a" : `${Math.round(value)}%`}</strong>
        </div>
      </div>
      {children}
      <svg className="spark" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={line} />
      </svg>
    </section>
  );
}
