export default function Gauge({ label, value, detail, points }: {
  label: string; value: string; detail: string; points: number[];
}) {
  const line = points.map((p, i) => `${(i + 120 - points.length) * (200 / 119)},${48 - p * 0.46}`).join(" ");
  return (
    <section className="box gauge">
      <header><span>{label}</span><strong>{value}</strong></header>
      <svg viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={line} />
      </svg>
      <small>{detail}</small>
    </section>
  );
}
