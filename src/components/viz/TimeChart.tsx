import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { EPISODES, TEXT } from "@/lib/palette";

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
  dash?: boolean;
  width?: number;
  endLabel?: boolean;
}

/** Quarterly line chart: recessive grid, 2px lines, shaded episodes, direct labels at the line ends, crosshair tooltip. */
export function TimeChart({
  data,
  series,
  height = 340,
  yDomain = [0, 1],
  yLabel = "index (0 = most liquid, 1 = least liquid)",
  episodes = true,
  refLine,
  xKey = "period",
  digits = 3,
}: {
  data: Record<string, string | number | null>[];
  series: SeriesDef[];
  height?: number;
  yDomain?: [number | "auto", number | "auto"];
  yLabel?: string;
  episodes?: boolean;
  refLine?: { y: number; label: string };
  xKey?: string;
  digits?: number;
}) {
  const periods = data.map((d) => String(d[xKey]));
  const lastIdx = Object.fromEntries(
    series.map((s) => {
      let k = -1;
      data.forEach((d, i) => {
        if (d[s.key] !== null && d[s.key] !== undefined) k = i;
      });
      return [s.key, k];
    }),
  );
  const ticks = periods.filter((p) => p.endsWith("Q1"));
  // room for the longest end label (12px text, about 7px per character), at least 110px
  const longest = Math.max(
    0,
    ...series.filter((s) => s.endLabel !== false).map((s) => s.label.length),
  );
  const rightMargin = Math.max(110, Math.ceil(longest * 7 + 14));
  const labelDy = dodgeLabels(data, series, lastIdx, yDomain, height);
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: rightMargin, bottom: 10, left: 10 }}>
          <CartesianGrid stroke={TEXT.grid} vertical={false} />
          {episodes &&
            EPISODES.filter((e) => periods.includes(e.from) && periods.includes(e.to)).map((e) => (
              <ReferenceArea
                key={e.label}
                x1={e.from}
                x2={e.to}
                fill="#efefef"
                fillOpacity={1}
                ifOverflow="extendDomain"
                label={{
                  value: e.label,
                  position: "insideTop",
                  fill: TEXT.secondary,
                  fontSize: 11,
                }}
              />
            ))}
          {refLine && (
            <ReferenceLine
              y={refLine.y}
              stroke="#9c9c9c"
              strokeDasharray="4 4"
              label={{
                value: refLine.label,
                position: "right",
                fill: TEXT.secondary,
                fontSize: 11,
              }}
            />
          )}
          <XAxis
            dataKey={xKey}
            ticks={ticks}
            tickFormatter={(p: string) => p.slice(0, 4)}
            tick={{ fill: TEXT.secondary, fontSize: 12 }}
            stroke={TEXT.grid}
          />
          <YAxis
            domain={yDomain}
            tick={{ fill: TEXT.secondary, fontSize: 12 }}
            stroke={TEXT.grid}
            width={56}
            label={{
              value: yLabel,
              angle: -90,
              position: "insideLeft",
              fill: TEXT.secondary,
              fontSize: 11,
              dy: 90,
            }}
          />
          <Tooltip
            formatter={(v: number | string, name: string) => [
              typeof v === "number" ? v.toFixed(digits) : v,
              name,
            ]}
            labelStyle={{ color: TEXT.primary, fontWeight: 600 }}
            contentStyle={{ fontSize: 12 }}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeDasharray={s.dash ? "5 4" : undefined}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }}
              connectNulls={false}
              isAnimationActive={false}
              label={
                s.endLabel === false
                  ? undefined
                  : (p: { x?: number; y?: number; index?: number }) =>
                      p.index === lastIdx[s.key] ? (
                        <text
                          key={`${s.key}-lbl`}
                          x={(p.x ?? 0) + 6}
                          y={(p.y ?? 0) + 4 + (labelDy[s.key] ?? 0)}
                          fontSize={12}
                          fill={TEXT.primary}
                        >
                          {s.label}
                        </text>
                      ) : (
                        <g key={`${s.key}-${p.index}`} />
                      )
              }
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical offsets (px) that keep the end labels at least 13 px apart. */
function dodgeLabels(
  data: Record<string, string | number | null>[],
  series: SeriesDef[],
  lastIdx: Record<string, number>,
  yDomain: [number | "auto", number | "auto"],
  height: number,
): Record<string, number> {
  const vals: number[] = [];
  for (const d of data)
    for (const s of series) {
      const v = d[s.key];
      if (typeof v === "number") vals.push(v);
    }
  if (!vals.length) return {};
  const lo = typeof yDomain[0] === "number" ? yDomain[0] : Math.min(...vals);
  const hi = typeof yDomain[1] === "number" ? yDomain[1] : Math.max(...vals);
  const plotH = height - 50; // margins and the x axis
  const px = hi > lo ? plotH / (hi - lo) : 0;
  const pts = series
    .filter((s) => s.endLabel !== false && (lastIdx[s.key] ?? -1) >= 0)
    .map((s) => {
      const v = data[lastIdx[s.key]!]![s.key] as number;
      return { key: s.key, y: (hi - v) * px };
    })
    .sort((a, b) => a.y - b.y);
  const GAP = 13;
  const pos = pts.map((p) => p.y);
  for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i]!, pos[i - 1]! + GAP);
  // shift the stack back up if it ran below the plot
  const over = (pos[pos.length - 1] ?? 0) - plotH;
  if (over > 0) for (let i = 0; i < pos.length; i++) pos[i] = pos[i]! - over;
  for (let i = pos.length - 2; i >= 0; i--) pos[i] = Math.min(pos[i]!, pos[i + 1]! - GAP);
  return Object.fromEntries(pts.map((p, i) => [p.key, pos[i]! - p.y]));
}
