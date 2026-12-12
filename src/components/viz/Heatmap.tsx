import { useState } from "react";

import { seqColor, TEXT } from "@/lib/palette";

/** Unit × quarter heatmap on the sequential blue ramp; blank = no score. Per-cell hover. */
export function Heatmap({
  rows,
  periods,
  cellH = 12,
  groupOf,
}: {
  rows: { label: string; values: (number | null)[]; group?: string }[];
  periods: string[];
  cellH?: number;
  groupOf?: boolean;
}) {
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);
  const left = 170;
  const top = 22;
  const cellW = 14;
  const width = left + periods.length * cellW + 10;
  const height = top + rows.length * cellH + 46;
  const h = hover ? rows[hover.r] : null;
  return (
    <div className="relative overflow-x-auto">
      <svg
        className="chart-svg"
        width={width}
        height={height}
        role="img"
        aria-label="heatmap of the index by unit and quarter"
      >
        {periods.map((p, c) =>
          p.endsWith("Q1") ? (
            <text key={p} x={left + c * cellW} y={14} fontSize={11} fill={TEXT.secondary}>
              {p.slice(0, 4)}
            </text>
          ) : null,
        )}
        {rows.map((row, r) => (
          <g key={row.label + r}>
            <text
              x={left - 6}
              y={top + r * cellH + cellH - 2}
              fontSize={Math.min(11, cellH - 1)}
              textAnchor="end"
              fill={TEXT.primary}
            >
              {row.label}
            </text>
            {row.values.map((v, c) => (
              <rect
                key={c}
                x={left + c * cellW}
                y={top + r * cellH}
                width={cellW - 1}
                height={cellH - 1}
                fill={seqColor(v)}
                onMouseEnter={() => setHover({ r, c })}
                onMouseLeave={() => setHover(null)}
              />
            ))}
            {groupOf && r > 0 && rows[r - 1]?.group !== row.group && (
              <line
                x1={0}
                x2={width}
                y1={top + r * cellH - 0.5}
                y2={top + r * cellH - 0.5}
                stroke={TEXT.primary}
                strokeWidth={1}
              />
            )}
          </g>
        ))}
        {/* legend: sequential ramp */}
        {Array.from({ length: 11 }, (_, i) => (
          <rect
            key={i}
            x={left + i * 24}
            y={top + rows.length * cellH + 14}
            width={23}
            height={10}
            fill={seqColor(i / 10 - 1e-9)}
          />
        ))}
        <text x={left} y={top + rows.length * cellH + 38} fontSize={11} fill={TEXT.secondary}>
          0 most liquid
        </text>
        <text
          x={left + 11 * 24}
          y={top + rows.length * cellH + 38}
          fontSize={11}
          fill={TEXT.secondary}
          textAnchor="end"
        >
          1 least liquid
        </text>
        <rect
          x={left + 11 * 24 + 16}
          y={top + rows.length * cellH + 14}
          width={23}
          height={10}
          fill={seqColor(null)}
          stroke="#ccc"
        />
        <text
          x={left + 11 * 24 + 44}
          y={top + rows.length * cellH + 23}
          fontSize={11}
          fill={TEXT.secondary}
        >
          no score
        </text>
      </svg>
      {hover && h && (
        <div className="pointer-events-none absolute right-2 top-2 rounded border border-border bg-popover px-2 py-1 text-xs shadow">
          <b>{h.label}</b> · {periods[hover.c]} ·{" "}
          {h.values[hover.c] === null ? "no score" : (h.values[hover.c] as number).toFixed(3)}
        </div>
      )}
    </div>
  );
}
