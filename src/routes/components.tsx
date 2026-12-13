import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Field, LevelControl } from "@/components/controls/IndexControls";
import { Page, WithData } from "@/components/layout/Shell";
import { ChartFrame } from "@/components/viz/ChartFrame";
import { TimeChart } from "@/components/viz/TimeChart";
import { componentSeries } from "@/engine/indexCalc";
import type { DataBundle } from "@/engine/types";
import type { Level } from "@/lib/derive";
import { MAINLAND_COLOR, regionColor } from "@/lib/palette";
import { COMPONENT_LABEL, COMPONENT_SIGN_NOTE, useSpec } from "@/lib/spec";

export const Route = createFileRoute("/components")({
  head: () => ({
    meta: [
      { title: "Components · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Components · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content: "The full-window score of each liquidity component, by region and municipality.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content: "The full-window score of each liquidity component, by region and municipality.",
      },
    ],
  }),
  component: ComponentsPage,
});

function ComponentsPage() {
  return (
    <Page
      title="Components"
      intro="The full-window score of each component, by unit and quarter. Every component is signed so that a higher score is less liquid, then placed on the ruler: 0 = most liquid, 1 = least liquid."
    >
      <WithData>{(d) => <Body d={d} />}</WithData>
    </Page>
  );
}

function Body({ d }: { d: DataBundle }) {
  const { spec } = useSpec();
  const periods = d.scores.periods;
  const [level, setLevel] = useState<Level>("regional");
  const block = level === "dense" ? d.scores.municipal_dense : d.scores.municipal_national;
  const [unit, setUnit] = useState(0);
  const comps = level === "regional" ? d.scores.components.regional : d.scores.components.municipal;
  const units = block.units
    .map((u, j) => ({ ...u, j }))
    .sort((a, b) => a.municipality.localeCompare(b.municipality));
  const uj = Math.min(unit, block.units.length - 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-8 rounded-lg border border-border bg-card p-4">
        <LevelControl
          level={level}
          onChange={(l) => (setLevel(l), setUnit(0))}
          options={[
            ["regional", "Regions"],
            ["dense", "Municipalities — dense set (own ruler)"],
            ["all", "All mainland municipalities (national ruler)"],
          ]}
        />
        {level !== "regional" && (
          <Field label="Municipality">
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
              value={uj}
              onChange={(e) => setUnit(Number(e.target.value))}
            >
              {units.map((u) => (
                <option key={u.j} value={u.j}>
                  {u.municipality} ({u.sir_region})
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {comps.map((c) => {
          const cols: Record<string, (number | null)[]> =
            level === "regional"
              ? Object.fromEntries(
                  d.scores.regional.units.map((r) => [
                    r,
                    componentSeries(
                      d.scores.regional.k[r] ?? {},
                      d.scores.regional.N,
                      c,
                      periods.length,
                    ),
                  ]),
                )
              : { unit: componentSeries(block.k[uj] ?? {}, block.N, c, periods.length) };
          const data = periods.map((p, i) => ({
            period: p,
            ...Object.fromEntries(Object.entries(cols).map(([k, s]) => [k, s[i] ?? null])),
          }));
          const series =
            level === "regional"
              ? d.scores.regional.units.map((r) => ({ key: r, label: r, color: regionColor(r) }))
              : [
                  {
                    key: "unit",
                    label: block.units[uj]?.municipality ?? "",
                    color: MAINLAND_COLOR,
                  },
                ];
          return (
            <ChartFrame
              key={c}
              title={`${COMPONENT_LABEL[c]}${spec.components.includes(c) ? "" : " (not in your component choice)"}`}
              subtitle={`Sign: ${COMPONENT_SIGN_NOTE[c]}`}
              csv={data}
              csvName={`component_${c}_${level}`}
              legend={series.map((s) => ({ label: s.label, color: s.color }))}
            >
              <TimeChart data={data} series={series} height={260} yLabel="score (0–1)" />
            </ChartFrame>
          );
        })}
      </div>
    </div>
  );
}
