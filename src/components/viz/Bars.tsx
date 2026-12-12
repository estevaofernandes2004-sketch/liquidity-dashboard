import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { TEXT } from "@/lib/palette";

/** Grouped bars: thin bars, 2px gap, rounded data-ends, per-bar tooltip. */
export function GroupedBars({
  data,
  xKey,
  bars,
  height = 300,
  yLabel,
  digits = 3,
  zeroLine = false,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  bars: { key: string; label: string; color: string }[];
  height?: number;
  yLabel: string;
  digits?: number;
  zeroLine?: boolean;
}) {
  // Recharts spreads each row onto the bar element, so a field named "ref" or "key" would
  // become a React prop: the keys are prefixed here.
  const k = (key: string) => `v_${key}`;
  const rows = data.map((r) => Object.fromEntries(Object.entries(r).map(([c, v]) => [k(c), v])));
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart
          data={rows}
          margin={{ top: 10, right: 20, bottom: 10, left: 10 }}
          barGap={2}
          barCategoryGap="22%"
        >
          <CartesianGrid stroke={TEXT.grid} vertical={false} />
          <XAxis
            interval={0}
            dataKey={k(xKey)}
            tick={{ fill: TEXT.secondary, fontSize: 12 }}
            stroke={TEXT.grid}
          />
          <YAxis
            tick={{ fill: TEXT.secondary, fontSize: 12 }}
            stroke={TEXT.grid}
            width={60}
            label={{
              value: yLabel,
              angle: -90,
              position: "insideLeft",
              fill: TEXT.secondary,
              fontSize: 11,
              dy: 60,
            }}
          />
          {zeroLine && <ReferenceLine y={0} stroke="#9c9c9c" />}
          <Tooltip
            formatter={(v: number, name: string) => [
              typeof v === "number" ? v.toFixed(digits) : v,
              name,
            ]}
            contentStyle={{ fontSize: 12 }}
            cursor={{ fill: "#f3f3f3" }}
          />
          {bars.map((b) => (
            <Bar
              key={b.key}
              dataKey={k(b.key)}
              name={b.label}
              fill={b.color}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
              maxBarSize={28}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
