import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import {
  ComponentControls,
  Field,
  LevelControl,
  PeriodControl,
  ThresholdControl,
} from "@/components/controls/IndexControls";
import { Page, WithData } from "@/components/layout/Shell";
import { AutoTable, ChartFrame, type LegendItem } from "@/components/viz/ChartFrame";
import { Heatmap } from "@/components/viz/Heatmap";
import { TimeChart, type SeriesDef } from "@/components/viz/TimeChart";
import { breadth, type Series } from "@/engine/indexCalc";
import type { DataBundle } from "@/engine/types";
import { isMuni, LEVEL_LABEL, levelIndex, type Level } from "@/lib/derive";
import { EXTRA_SLOTS, MAINLAND_COLOR, regionColor } from "@/lib/palette";
import { useSpec } from "@/lib/spec";

export const Route = createFileRoute("/explorer")({
  head: () => ({
    meta: [
      { title: "Index explorer · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Index explorer · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content:
          "Rebuild the full-window index with other components, weights and rules, by region and municipality.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Rebuild the full-window index with other components, weights and rules, by region and municipality.",
      },
    ],
  }),
  component: Explorer,
});

function Explorer() {
  return (
    <Page
      title="Index explorer"
      intro="The full-window index, rebuilt in your browser from the component scores. With the default settings it is exactly the index of the thesis; any change is an exploratory run."
    >
      <WithData>{(d) => <ExplorerBody d={d} />}</WithData>
    </Page>
  );
}

const BORDER = "2020Q1";
const OLD_BORDER_REGIONS = ["Centro", "Alentejo"];
const at = (s: Series | undefined, i: number): number | null => s?.[i] ?? null;
const ser = (a: Series[], j: number): Series => a[j] ?? [];
/** Differences below 1e-12 are floating-point noise (the tests compare at 1e-9): shown as 0. */
const snap = (x: number) => (Math.abs(x) < 1e-12 ? 0 : x);

function ExplorerBody({ d }: { d: DataBundle }) {
  const { spec } = useSpec();
  const periods = d.scores.periods;
  const [level, setLevel] = useState<Level>("regional");
  const [from, setFrom] = useState(periods[0]!);
  const [to, setTo] = useState(periods[periods.length - 1]!);
  const [regions, setRegions] = useState<string[]>(d.scores.regional.units);
  const [muniPick, setMuniPick] = useState<(string | null)[]>([null, null, null]);
  const [heatRegion, setHeatRegion] = useState<string>("all");
  const [quarter, setQuarter] = useState(periods[periods.length - 1]!);

  const L = useMemo(() => levelIndex(d, spec, level), [d, spec, level]);
  const i0 = periods.indexOf(from);
  const i1 = periods.indexOf(to);
  const win = periods.slice(i0, i1 + 1);

  // ---- line chart
  const lines: {
    key: string;
    label: string;
    color: string;
    s: Series;
    off: Series;
    oldBorders: boolean;
  }[] = [];
  if (level === "mainland")
    lines.push({
      key: "Mainland",
      label: "Mainland",
      color: MAINLAND_COLOR,
      s: ser(L.series, 0),
      off: ser(L.official, 0),
      oldBorders: false,
    });
  else if (level === "regional")
    L.units.forEach((u, j) => {
      if (regions.includes(u.key))
        lines.push({
          key: u.key,
          label: u.label,
          color: regionColor(u.key),
          s: ser(L.series, j),
          off: ser(L.official, j),
          oldBorders: OLD_BORDER_REGIONS.includes(u.key),
        });
    });
  else
    muniPick.forEach((k, slot) => {
      const j = L.units.findIndex((u) => u.key === k);
      if (k && j >= 0)
        lines.push({
          key: `m${slot}`,
          label: L.units[j]!.label,
          color: EXTRA_SLOTS[slot] ?? "#666666",
          s: ser(L.series, j),
          off: ser(L.official, j),
          oldBorders: false,
        });
    });
  const bi = periods.indexOf(BORDER);
  const lineData = win.map((p) => {
    const i = periods.indexOf(p);
    const row: Record<string, string | number | null> = { period: p };
    for (const l of lines) {
      if (l.oldBorders) {
        row[l.key] = i >= bi ? at(l.s, i) : null;
        row[`${l.key}_old`] = i <= bi ? at(l.s, i) : null;
      } else row[l.key] = at(l.s, i);
      const a = at(l.s, i);
      const b = at(l.off, i);
      row[`${l.key}_diff`] = a !== null && b !== null ? snap(a - b) : null;
    }
    return row;
  });
  // symmetric axis for the difference chart; no chart when every difference is zero
  let diffMax = 0;
  for (const r of lineData)
    for (const l of lines) {
      const v = r[`${l.key}_diff`];
      if (typeof v === "number") diffMax = Math.max(diffMax, Math.abs(v));
    }
  const noDifference = lines.length > 0 && diffMax === 0; // the index equals the thesis index
  diffMax = diffMax === 0 ? 0.05 : Math.ceil(diffMax * 20) / 20;
  const series: SeriesDef[] = lines.flatMap((l) =>
    l.oldBorders
      ? [
          { key: l.key, label: l.label, color: l.color },
          {
            key: `${l.key}_old`,
            label: `${l.label} (SIR old borders)`,
            color: l.color,
            dash: true,
            endLabel: false,
          },
        ]
      : [{ key: l.key, label: l.label, color: l.color }],
  );
  const legend: LegendItem[] = lines.map((l) => ({ label: l.label, color: l.color }));
  if (lines.some((l) => l.oldBorders))
    legend.push({
      label: "dashed: SIR old borders (Centro, Alentejo before 2020Q1)",
      color: "#666666",
      dash: true,
    });
  const csvLines = lineData.map((r) => {
    const o: Record<string, unknown> = { period: r["period"] };
    for (const l of lines) {
      const i = periods.indexOf(String(r["period"]));
      o[l.label] = at(l.s, i);
      if (l.oldBorders) o[`${l.label} sir_old_borders`] = i < bi ? 1 : 0;
    }
    return o;
  });

  // ---- heatmap and breadth: municipal level (the dense set when the level is regional or mainland)
  const muniLevel: Level = isMuni(level) ? level : "dense";
  const M = useMemo(() => (isMuni(level) ? L : levelIndex(d, spec, "dense")), [d, spec, level, L]);
  const breadthLevel: Level = isMuni(level) ? level : "all";
  const B = useMemo(
    () => (breadthLevel === level ? L : levelIndex(d, spec, breadthLevel)),
    [d, spec, level, breadthLevel, L],
  );
  const heatRegions = [...new Set(M.units.map((u) => u.sirRegion ?? u.region))];
  const heatSel = heatRegions.includes(heatRegion) ? heatRegion : "all"; // a region not in this set falls back to all
  const heatRows = M.units
    .map((u, j) => ({ u, v: ser(M.series, j) }))
    .filter((x) => (heatSel === "all" ? true : (x.u.sirRegion ?? x.u.region) === heatSel))
    .filter((x) => x.v.some((v) => v !== null))
    .sort(
      (a, b) =>
        (a.u.sirRegion ?? "").localeCompare(b.u.sirRegion ?? "") ||
        a.u.label.localeCompare(b.u.label),
    )
    .map((x) => ({
      label: `${x.u.label}`,
      group: x.u.sirRegion ?? x.u.region,
      values: x.v.slice(i0, i1 + 1),
    }));
  const blk = breadthLevel === "dense" ? d.scores.municipal_dense : d.scores.municipal_national;
  const br = breadth(B.series, blk.units, spec.threshold, periods.length);
  const brRegions = d.scores.regional.units.filter((r) => br[r]);
  // the dense set has no Norte municipalities outside SIR AM Porto
  const brLabel = (r: string) =>
    breadthLevel === "dense" && r === "Norte" ? "Norte (AM Porto only)" : r;
  const brData = win.map((p) => ({
    period: p,
    ...Object.fromEntries(brRegions.map((r) => [r, br[r]?.share[periods.indexOf(p)] ?? null])),
  }));

  // ---- ranking for a quarter
  const qi = periods.indexOf(quarter);
  const ranking = L.units
    .map((u, j) => ({
      unit: u.label,
      region: u.sirRegion ?? u.region,
      index: at(L.series[j], qi),
      flagged:
        at(L.series[j], qi) === null
          ? null
          : (at(L.series[j], qi) as number) > spec.threshold
            ? "yes"
            : "no",
      official_index: at(L.official[j], qi),
      difference:
        at(L.series[j], qi) !== null && at(L.official[j], qi) !== null
          ? snap((at(L.series[j], qi) as number) - (at(L.official[j], qi) as number))
          : null,
      sir_old_borders:
        level === "regional" && OLD_BORDER_REGIONS.includes(u.key) && quarter < BORDER ? "yes" : "",
    }))
    .filter((r) => r.index !== null)
    .sort((a, b) => (b.index as number) - (a.index as number))
    .map((r, i) => ({ rank: i + 1, ...r }));

  const muniOptions = L.units
    .map((u, j) => ({ ...u, j }))
    .filter((u) => ser(L.series, u.j).some((v) => v !== null))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside
        id="design"
        className="scroll-mt-4 space-y-5 rounded-lg border border-border bg-card p-4 lg:sticky lg:top-12 lg:self-start"
      >
        <LevelControl
          level={level}
          onChange={setLevel}
          options={(Object.keys(LEVEL_LABEL) as Level[]).map((l) => [l, LEVEL_LABEL[l]])}
        />
        <ComponentControls data={d} level={level} />
        <ThresholdControl />
        <PeriodControl
          periods={periods}
          from={from}
          to={to}
          onChange={(f, t) => (setFrom(f), setTo(t))}
        />
        {level === "regional" && (
          <Field label="Regions shown">
            {d.scores.regional.units.map((r) => (
              <label key={r} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={regions.includes(r)}
                  onChange={(e) =>
                    setRegions(e.target.checked ? [...regions, r] : regions.filter((x) => x !== r))
                  }
                />
                <span
                  className="inline-block size-3 rounded-sm"
                  style={{ background: regionColor(r) }}
                />{" "}
                {r}
              </label>
            ))}
          </Field>
        )}
        {isMuni(level) && (
          <Field label="Municipalities shown (up to 3)">
            {muniPick.map((k, slot) => (
              <div key={slot} className="flex items-center gap-2">
                <span
                  className="inline-block size-3 shrink-0 rounded-sm"
                  style={{ background: EXTRA_SLOTS[slot] }}
                />
                <select
                  className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
                  value={k ?? ""}
                  onChange={(e) =>
                    setMuniPick(muniPick.map((x, s) => (s === slot ? e.target.value || null : x)))
                  }
                >
                  <option value="">—</option>
                  {muniOptions.map((u) => (
                    <option key={u.key} value={u.key}>
                      {u.label} ({u.sirRegion})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </Field>
        )}
      </aside>

      <div className="min-w-0 space-y-6">
        <ChartFrame
          title={`Full-window index — ${LEVEL_LABEL[level]}`}
          subtitle={`${from}–${to}. Dashed horizontal line: the flag threshold (${spec.threshold}).`}
          csv={csvLines}
          csvName={`index_${level}`}
          legend={legend}
        >
          {lines.length ? (
            <TimeChart
              data={lineData}
              series={series}
              refLine={{ y: spec.threshold, label: `flag ${spec.threshold}` }}
            />
          ) : (
            <p className="py-10 text-center text-muted-foreground">
              {isMuni(level)
                ? "Choose up to three municipalities on the left."
                : "Choose at least one region."}
            </p>
          )}
        </ChartFrame>

        <ChartFrame
          title={`Difference against the official index — ${LEVEL_LABEL[level]}`}
          subtitle="This specification minus the thesis specification, same units and quarters."
          csv={lineData.map((r) => ({
            period: r["period"],
            ...Object.fromEntries(lines.map((l) => [l.label, r[`${l.key}_diff`]])),
          }))}
          csvName={`difference_vs_official_${level}`}
          legend={
            noDifference || !lines.length
              ? []
              : lines.map((l) => ({ label: l.label, color: l.color }))
          }
          png={!noDifference && lines.length > 0}
        >
          {noDifference ? (
            <div className="rounded-md bg-muted/50 px-4 py-8 text-center text-base text-foreground">
              <p className="font-medium">
                This specification gives the same index as the thesis, so there is no difference.
              </p>
              <p className="mt-1 text-muted-foreground">
                Play with the components or the weights on the left (for example, untick one
                component) to see how the index differs from the official results.
              </p>
            </div>
          ) : lines.length ? (
            <TimeChart
              data={lineData}
              series={lines.map((l) => ({ key: `${l.key}_diff`, label: l.label, color: l.color }))}
              yDomain={[-diffMax, diffMax]}
              yLabel="difference"
              refLine={{ y: 0, label: "0" }}
              height={240}
            />
          ) : (
            <p className="py-10 text-center text-muted-foreground">
              {isMuni(level)
                ? "Choose up to three municipalities on the left."
                : "Choose at least one region."}
            </p>
          )}
        </ChartFrame>

        <ChartFrame
          title={`Municipal heatmap — ${LEVEL_LABEL[muniLevel]}`}
          subtitle={
            <span className="flex flex-wrap items-center gap-2">
              Rows: municipalities, grouped by SIR region; blank: no score.
              <select
                className="rounded-md border border-input bg-background px-2 py-0.5 text-sm"
                value={heatSel}
                onChange={(e) => setHeatRegion(e.target.value)}
              >
                <option value="all">
                  {muniLevel === "dense"
                    ? "All dense-set regions (AM Lisboa, AM Porto, Algarve)"
                    : "All SIR regions"}
                </option>
                {heatRegions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </span>
          }
          csv={heatRows.map((r) => ({
            municipality: r.label,
            sir_region: r.group,
            ...Object.fromEntries(win.map((p, i) => [p, r.values[i]])),
          }))}
          csvName={`heatmap_${muniLevel}`}
        >
          <Heatmap rows={heatRows} periods={win} cellH={heatRows.length > 80 ? 7 : 12} groupOf />
        </ChartFrame>

        <ChartFrame
          title={`Breadth: share of municipalities above ${spec.threshold} — ${LEVEL_LABEL[breadthLevel]}`}
          subtitle="Share of the scored municipalities of each region whose index is above the flag threshold (AM Porto counts in Norte)."
          csv={brData.map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([k, v]) => [k === "period" ? k : brLabel(k), v]),
            ),
          )}
          csvName={`breadth_${breadthLevel}`}
          legend={brRegions.map((r) => ({ label: brLabel(r), color: regionColor(r) }))}
        >
          <TimeChart
            data={brData}
            series={brRegions.map((r) => ({ key: r, label: brLabel(r), color: regionColor(r) }))}
            yLabel="share above the threshold"
            digits={2}
          />
        </ChartFrame>

        <ChartFrame
          title={`Ranking in ${quarter} — ${LEVEL_LABEL[level]}`}
          subtitle={
            <span className="flex items-center gap-2">
              Least liquid first.
              <select
                className="rounded-md border border-input bg-background px-2 py-0.5 text-sm"
                value={quarter}
                onChange={(e) => setQuarter(e.target.value)}
              >
                {periods.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </span>
          }
          csv={ranking}
          csvName={`ranking_${level}_${quarter}`}
          png={false}
        >
          <div className="max-h-[420px] overflow-auto">
            <AutoTable rows={ranking} />
          </div>
        </ChartFrame>
      </div>
    </div>
  );
}
