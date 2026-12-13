import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { ForecastControls } from "@/components/controls/ForecastControls";
import { ComponentControls } from "@/components/controls/IndexControls";
import { Note, Page, RULER_NOTE, WithData } from "@/components/layout/Shell";
import { GroupedBars } from "@/components/viz/Bars";
import { AutoTable, ChartFrame } from "@/components/viz/ChartFrame";
import type { DataBundle } from "@/engine/types";
import { officialScenario } from "@/engine/validation";
import { i2q, toObjects } from "@/engine/util";
import { gbRun, runForecast, type ForecastRun } from "@/lib/derive";
import { fmt4, officialTable, type Row } from "@/lib/official";
import { regionColor } from "@/lib/palette";
import { shortVar, THESIS_VARIABLES, useSpec, VARIABLES } from "@/lib/spec";

export const Route = createFileRoute("/scenarios")({
  head: () => ({
    meta: [
      { title: "Scenarios · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Scenarios · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content:
          "How the final-round Model B forecast of liquidity changes under shocks to one macro variable.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "How the final-round Model B forecast of liquidity changes under shocks to one macro variable.",
      },
    ],
  }),
  component: ScenariosPage,
});

function ScenariosPage() {
  return (
    <Page
      title="Scenarios"
      intro="With the models of the final round, the change of the variable during the forecast year (fwd) is set to 0 — the no-shock scenario — and to ±1 and ±2 standard deviations of its training values, while its change over the past year (chg) stays at its observed value. Shocks outside the range seen in training are flagged."
    >
      <Note>{RULER_NOTE}</Note>
      <WithData>{(d) => <Body d={d} />}</WithData>
    </Page>
  );
}

const shockLabel = (k: number) => (k === 0 ? "no shock" : `${k > 0 ? "+" : "−"}${Math.abs(k)} SD`);

function changeChart(
  rows: { shock: number; region: string; change: number; outside: boolean }[],
  regions: string[],
) {
  const shocks = [...new Set(rows.map((r) => r.shock))].sort((a, b) => a - b);
  return shocks.map((k) => {
    const out = rows.find((r) => r.shock === k)?.outside;
    return {
      shock: `${shockLabel(k)}${out ? " ⚠" : ""}`,
      ...Object.fromEntries(
        regions.map((r) => [r, rows.find((x) => x.shock === k && x.region === r)?.change ?? null]),
      ),
    };
  });
}

function Body({ d }: { d: DataBundle }) {
  const { spec } = useSpec();
  const run = useMemo(
    () => runForecast(d, { ...spec, macroCols: "fwd+chg" }, spec.variable),
    [d, spec],
  );
  const regions = d.cube.regions;
  const bars = regions.map((r) => ({ key: r, label: r, color: regionColor(r) }));
  const officialDates = useMemo(
    () =>
      Object.fromEntries(
        THESIS_VARIABLES.map(({ key }) => [key, officialScenario(d, key)?.date ?? null]),
      ) as Record<string, number | null>,
    [d],
  );
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Official scenarios (thesis specification)</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          {THESIS_VARIABLES.flatMap(({ key: v }) =>
            (["ridge", "gb"] as const).map((m) => {
              const date = officialDates[v] ?? null;
              const t = officialTable(d, `model_b_${v}`, `model_b_${v}_scenarios`);
              const rows = t.map((x) => ({
                shock: x["shock (SD)"] as number,
                region: x["region"] as string,
                change: x[`${m} change`] as number,
                outside: !!x["outside training range"],
              }));
              return (
                <ChartFrame
                  key={`${v}-${m}`}
                  title={`Model B (${shortVar(v)}), ${m === "ridge" ? "ridge" : "gradient boosting"} — official run`}
                  subtitle={`${date === null ? "" : `Scenario date ${i2q(date)} (forecast for ${i2q(date + 4)}). `}Change in the forecast index against the no-shock scenario, by region; ⚠ marks shocks outside the training range.`}
                  csv={t}
                  csvName={`official_scenarios_${v}_${m}`}
                  legend={bars.map((b) => ({ label: b.label, color: b.color }))}
                >
                  <GroupedBars
                    data={changeChart(rows, regions)}
                    xKey="shock"
                    bars={bars}
                    yLabel="change in the index"
                    zeroLine
                    height={260}
                  />
                </ChartFrame>
              );
            }),
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Your scenario (ridge, computed in your browser)</h2>
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-5 rounded-lg border border-border bg-card p-4 lg:sticky lg:top-12 lg:self-start">
            <ComponentControls data={d} level="regional" showWeights={false} />
            <ForecastControls scenarios />
            <p className="text-xs text-muted-foreground">
              Scenarios need fwd + chg; the macro columns choice of the forecasting page does not
              apply here.
            </p>
          </aside>
          <div className="min-w-0 space-y-6">
            {"error" in run ? (
              <p className="text-destructive">{run.error}</p>
            ) : (
              <Mine d={d} r={run as ForecastRun} />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Mine({ d, r }: { d: DataBundle; r: ForecastRun }) {
  const regions = d.cube.regions;
  const bars = regions.map((x) => ({ key: x, label: x, color: regionColor(x) }));
  const s = r.scen;
  const label = VARIABLES.find((v) => v.key === r.variable)?.label ?? r.variable;
  const gb = gbRun(d, r.gbKeyB)?.scenarios ?? null;
  if (!s)
    return (
      <p className="text-muted-foreground">
        No scenario: the final round does not have the 40 training rows it needs with this choice.
      </p>
    );
  const table = s.rows.map((x) => ({
    shock: shockLabel(x.shock),
    [`fwd_${r.variable}`]: fmt4(x.fwd),
    "outside training range": x.outside ? "yes" : "no",
    region: x.region,
    "forecast (ridge)": fmt4(x.ridge),
    "change vs no shock": fmt4(x.change),
  }));
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {label} · scenario date {i2q(s.date)} (forecast for {i2q(s.date + r.horizon)}) · final-round
        model trained on {s.nTrain} rows · SD of fwd = {s.sd.toFixed(3)}, training range{" "}
        {s.trainMin.toFixed(3)} to {s.trainMax.toFixed(3)}
      </p>
      <ChartFrame
        title="Change in the forecast index against the no-shock scenario — ridge"
        subtitle="By region; ⚠ marks shocks outside the training range of the variable."
        csv={table}
        csvName={`scenario_${r.variable}_h${r.horizon}`}
        legend={bars.map((b) => ({ label: b.label, color: b.color }))}
        table={<AutoTable rows={table} />}
      >
        <GroupedBars
          data={changeChart(s.rows, regions)}
          xKey="shock"
          bars={bars}
          yLabel="change in the index"
          zeroLine
        />
      </ChartFrame>
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="mb-1 font-semibold">Gradient boosting — precomputed run</h3>
        {gb ? (
          <AutoTable
            rows={toObjects<Row>(gb.rows).map((x) => ({
              shock: shockLabel(x["shock"] as number),
              "outside training range": x["outside"] ? "yes" : "no",
              region: x["region"],
              "forecast (gradient boosting)": fmt4(x["gb"]),
              "change vs no shock": fmt4(x["gb_change"]),
            }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            gradient boosting not available for this combination — ridge only
          </p>
        )}
      </div>
    </>
  );
}
