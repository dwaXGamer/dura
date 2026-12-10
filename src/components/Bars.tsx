/** Tiny SVG bar chart, no library. values in cents or counts. */
export function Bars({ data, format }: { data: { label: string; value: number }[]; format: (n: number) => string }) {
  const W = 600, H = 160, pad = 18, gap = 6;
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (W - gap * (data.length - 1)) / data.length;
  return (
    <svg className="bars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={data.map((d) => `${d.label}: ${format(d.value)}`).join(", ")} preserveAspectRatio="none">
      {data.map((d, i) => {
        const h = d.value > 0 ? Math.max(3, ((H - pad - 4) * d.value) / max) : 3;
        const x = i * (bw + gap);
        return (
          <g key={d.label + i}>
            <rect x={x} y={H - pad - h} width={bw} height={h} rx={4} className={d.value > 0 ? undefined : "zero"}><title>{`${d.label}: ${format(d.value)}`}</title></rect>
            {(data.length <= 14 || i % 2 === 0) && <text x={x + bw / 2} y={H - 4} textAnchor="middle">{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
