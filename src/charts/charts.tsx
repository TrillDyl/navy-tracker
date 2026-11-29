/** Lightweight hand-rolled SVG charts. Loaded lazily (see useLazyCharts). */

export interface Bar {
  label: string;
  value: number;
  title: string;
}

export function BarChart({
  bars,
  tone,
  height = 120,
  formatValue = String,
  label,
}: {
  bars: Bar[];
  tone: string;
  height?: number;
  formatValue?: (n: number) => string;
  label: string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const w = 100 / bars.length;
  const chartH = height - 20;
  return (
    <figure class="chart" aria-label={label}>
      <svg
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        width="100%"
        height={height}
        role="img"
        aria-label={`${label}: ${bars.map((b) => `${b.title} ${formatValue(b.value)}`).join(', ')}`}
      >
        <line
          x1="0"
          x2="100"
          y1={chartH}
          y2={chartH}
          class="chart-axis"
          vector-effect="non-scaling-stroke"
        />
        {bars.map((b, i) => {
          const h = (b.value / max) * (chartH - 14);
          return (
            <g key={i}>
              <rect
                x={i * w + w * 0.18}
                y={chartH - h}
                width={w * 0.64}
                height={Math.max(h, b.value > 0 ? 1.5 : 0)}
                rx="1"
                class={`chart-bar fill-${tone}`}
              >
                <title>{`${b.title}: ${formatValue(b.value)}`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
      <div class="chart-labels" style={{ gridTemplateColumns: `repeat(${bars.length}, 1fr)` }}>
        {bars.map((b, i) => (
          <span key={i}>{b.label}</span>
        ))}
      </div>
    </figure>
  );
}

export interface Point {
  x: number;
  y: number;
  highlight?: boolean;
  title: string;
}

/** Points joined by a line; highlighted points (vet weigh-ins) drawn as diamonds. */
export function LineChart({
  points,
  xLabel,
  yLabel,
  label,
}: {
  points: Point[];
  xLabel: string;
  yLabel: string;
  label: string;
}) {
  const W = 320;
  const H = 180;
  const pad = { l: 36, r: 12, t: 12, b: 28 };
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs, xMin + 1);
  const yMinRaw = Math.min(...ys);
  const yMaxRaw = Math.max(...ys);
  const span = Math.max(1, yMaxRaw - yMinRaw);
  const yMin = Math.max(0, Math.floor(yMinRaw - span * 0.15));
  const yMax = Math.ceil(yMaxRaw + span * 0.15);
  const sx = (x: number) => pad.l + ((x - xMin) / (xMax - xMin)) * (W - pad.l - pad.r);
  const sy = (y: number) => H - pad.b - ((y - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b);
  const path = points
    .map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
    .join('');
  const yTicks = [yMin, (yMin + yMax) / 2, yMax];
  // Whole weeks inside the data range, thinned to at most 6 labels.
  const first = Math.ceil(xMin);
  const last = Math.floor(xMax);
  const step = Math.max(1, Math.ceil((last - first + 1) / 6));
  const xTicks: number[] = [];
  for (let t = first; t <= last; t += step) xTicks.push(t);
  if (xTicks.length === 0) xTicks.push(Math.round((xMin + xMax) / 2));

  return (
    <figure class="chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} class="chart-grid" />
            <text x={pad.l - 6} y={sy(t) + 4} class="chart-text" text-anchor="end">
              {Math.round(t * 10) / 10}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={sx(t)} y={H - 8} class="chart-text" text-anchor="middle">
            {t}
          </text>
        ))}
        <path d={path} class="chart-line" fill="none" />
        {points.map((p, i) =>
          p.highlight ? (
            <rect
              key={i}
              x={sx(p.x) - 5}
              y={sy(p.y) - 5}
              width="10"
              height="10"
              transform={`rotate(45 ${sx(p.x)} ${sy(p.y)})`}
              class="chart-point-vet"
            >
              <title>{p.title}</title>
            </rect>
          ) : (
            <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="4.5" class="chart-point">
              <title>{p.title}</title>
            </circle>
          ),
        )}
      </svg>
      <figcaption class="chart-caption">
        {yLabel} by {xLabel} · ◆ vet weigh-in
      </figcaption>
    </figure>
  );
}
