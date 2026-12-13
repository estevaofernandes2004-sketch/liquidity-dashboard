import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { ForecastControls } from "@/components/controls/ForecastControls";
import { ComponentControls } from "@/components/controls/IndexControls";
import { Note, Page, RULER_NOTE, WithData } from "@/components/layout/Shell";
import { GroupedBars } from "@/components/viz/Bars";
import { AutoTable, ChartFrame } from "@/components/viz/ChartFrame";
import { TimeChart } from "@/components/viz/TimeChart";
import { errorsByRegion, type Errors, type Verdict } from "@/engine/rounds";
import type { DataBundle, GbRun, VerdictSummary } from "@/engine/types";
import { i2q, toObjects } from "@/engine/util";
import { gbRun, runForecast, type ForecastRun } from "@/lib/derive";
import { fmt4, fmtP, fmtPct, officialTable, type Row } from "@/lib/official";
import { MODEL_COLOR } from "@/lib/palette";
import { shortVar, THESIS_VARIABLES, useSpec, VARIABLES } from "@/lib/spec";

export const Route = createFileRoute("/forecasting")({
  head: () => ({
    meta: [
      { title: "Forecasting · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Forecasting · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content:
          "Model A and Model B forecasts of liquidity one year ahead, official results and an interactive ridge panel.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Model A and Model B forecasts of liquidity one year ahead, official results and an interactive ridge panel.",
      },
    ],
  }),
  component: ForecastingPage,
});

function ForecastingPage() {
  return (
    <Page
      title="Forecasting"
      intro="Can liquidity be forecast four quarters ahead? Model A uses liquidity alone (each component's score and its change over the past year); each Model B adds one macro variable. Both are judged against the simple reference (no change) by a success rule fixed before the results were seen."
    >
      <Note>{RULER_NOTE}</Note>
      <WithData>{(d) => <Body d={d} />}</WithData>
    </Page>
  );
}

const vLabel = (k: string) => VARIABLES.find((v) => v.key === k)?.label ?? k;

function Body({ d }: { d: DataBundle }) {
  return (
    <div className="space-y-10">
      <OfficialResults d={d} />
      <Interactive d={d} />
    </div>
  );
}

// ================================================================================================ official results

function verdictRows(rows: Row[], model: "ridge" | "gb") {
  return rows
    .filter((r) => r["model"] === model)
    .map((r) => ({
      against: r["against"],
      "average RMSE": fmt4(r["average RMSE"]),
      "comparison RMSE": fmt4(r["comparison RMSE"]),
      improvement: fmtPct(r["improvement"]),
      "rounds better": r["rounds better"],
      "passes the success rule": r["passes"] ? "yes" : "no",
      "Diebold–Mariano p": fmtP(r["p-value"]),
      "Clark–West p": r["against"] === "Model A" ? fmtP(r["CW p-value"]) : "—",
    }));
}

function errorRows(rows: Row[], cols: [string, string][]) {
  return rows.map((r) => ({
    round: r["round"],
    ...Object.fromEntries(cols.map(([k, l]) => [l, fmt4(r[k])])),
    "test rows": r["test rows"] ?? "",
  }));
}

function OfficialResults({ d }: { d: DataBundle }) {
  const vArows = toObjects<Row>(d.ml.model_a_verdict_recomputed);
  const errA = officialTable(d, "model_a", "model_a_errors");
  const vars = THESIS_VARIABLES.map((v) => v.key);
  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold">Official results (thesis specification)</h2>

      {(["ridge", "gb"] as const).map((m) => (
        <div key={m} className="space-y-4 rounded-lg border border-border p-4">
          <h3 className="text-lg font-semibold">
            {m === "ridge" ? "Ridge regression" : "Gradient boosting"} — official run
          </h3>
          <div className="grid gap-4 xl:grid-cols-3">
            <ChartFrame
              title={`Model A: RMSE by round (${m === "ridge" ? "ridge" : "gradient boosting"})`}
              subtitle="Lower is better. 2026: final round, not judged."
              csv={errA}
              csvName={`official_model_a_errors_${m}`}
              legend={[
                { label: "simple reference", color: MODEL_COLOR.ref },
                { label: "Model A", color: MODEL_COLOR.modelA },
              ]}
            >
              <GroupedBars
                data={errA
                  .filter((r) => !String(r["round"]).startsWith("average"))
                  .map((r) => ({
                    round: String(r["round"]),
                    ref: r["ref"] as number,
                    A: r[m] as number,
                  }))}
                xKey="round"
                bars={[
                  { key: "ref", label: "simple reference", color: MODEL_COLOR.ref },
                  { key: "A", label: "Model A", color: MODEL_COLOR.modelA },
                ]}
                yLabel="RMSE (0–1)"
                height={240}
              />
            </ChartFrame>
            {vars.map((v) => {
              const e = officialTable(d, `model_b_${v}`, `model_b_${v}_errors`);
              return (
                <ChartFrame
                  key={v}
                  title={`Model B (${shortVar(v)}): RMSE by round (${m === "ridge" ? "ridge" : "gradient boosting"})`}
                  subtitle="On the rows shared with Model A."
                  csv={e}
                  csvName={`official_model_b_${v}_errors_${m}`}
                  legend={[
                    { label: "simple reference", color: MODEL_COLOR.ref },
                    { label: "Model A", color: MODEL_COLOR.modelA },
                    { label: "Model B", color: MODEL_COLOR.modelB },
                  ]}
                >
                  <GroupedBars
                    data={e
                      .filter((r) => !String(r["round"]).startsWith("average"))
                      .map((r) => ({
                        round: String(r["round"]),
                        ref: r["ref"] as number,
                        A: r[`${m}_A`] as number,
                        B: r[m] as number,
                      }))}
                    xKey="round"
                    bars={[
                      { key: "ref", label: "simple reference", color: MODEL_COLOR.ref },
                      { key: "A", label: "Model A", color: MODEL_COLOR.modelA },
                      { key: "B", label: "Model B", color: MODEL_COLOR.modelB },
                    ]}
                    yLabel="RMSE (0–1)"
                    height={240}
                  />
                </ChartFrame>
              );
            })}
          </div>
          <div className="space-y-3">
            <h4 className="font-medium">Verdicts and significance tests</h4>
            <p className="text-sm text-muted-foreground">
              Success rule: average RMSE over the four judged rounds (2022–2025) at least 10% below
              the comparison, and lower in at least 3 of the 4 rounds. Diebold–Mariano
              (Harvey–Leybourne–Newbold correction) and Clark–West: one-sided p-values, reported
              next to the rule, not part of it. The foreign-demand and credit-standards notebooks
              report Diebold–Mariano only.
            </p>
            <div className="overflow-x-auto">
              <AutoTable
                rows={[
                  ...verdictRows(vArows, m).map((r) => ({
                    model: "Model A",
                    ...r,
                    against: "simple reference",
                    "Clark–West p": "—",
                  })),
                  ...vars.flatMap((v) =>
                    verdictRows(officialTable(d, `model_b_${v}`, `model_b_${v}_verdict`), m).map(
                      (r) => ({ model: `Model B (${shortVar(v)})`, ...r }),
                    ),
                  ),
                ]}
              />
            </div>
            <div className="overflow-x-auto">
              <AutoTable
                rows={errorRows(errA, [
                  ["ref", "simple reference"],
                  [m, "Model A"],
                ])}
              />
            </div>
          </div>
        </div>
      ))}

      <details className="rounded-lg border border-border p-4">
        <summary className="cursor-pointer text-lg font-semibold">
          Municipal extension (dense set, 43 municipalities) — official run, read only
        </summary>
        <div className="mt-4 space-y-4 text-sm">
          <p className="text-muted-foreground">
            Model A uses eight inputs (four components, no turnover). Regional unemployment enters
            each municipality with its region's value (AM Porto: Norte); the national variables
            (mortgage rate, foreign demand, credit standards) enter every municipality with the same
            value. The regional result is the main one.
          </p>
          <h4 className="font-medium">Model A, municipal — errors by round</h4>
          <AutoTable
            rows={errorRows(officialTable(d, "model_a_muni", "model_a_muni_errors"), [
              ["ref", "simple reference"],
              ["ridge", "ridge"],
              ["gb", "gradient boosting"],
            ])}
          />
          {vars.map((v) => (
            <div key={v} className="space-y-2">
              <h4 className="font-medium">Model B ({shortVar(v)}), municipal — verdicts</h4>
              <AutoTable
                rows={(["ridge", "gb"] as const).flatMap((m) =>
                  verdictRows(
                    officialTable(d, `model_b_${v}_muni`, `model_b_${v}_muni_verdict`),
                    m,
                  ).map((r) => ({ model: m === "ridge" ? "ridge" : "gradient boosting", ...r })),
                )}
              />
            </div>
          ))}
          <div className="space-y-2">
            <h4 className="font-medium">
              Model B with a local variable: {d.ml.labels["model_b_unemployment_local_muni"]} (Part
              III of model_b_unemployment)
            </h4>
            <AutoTable
              rows={(["ridge", "gb"] as const).flatMap((m) =>
                verdictRows(
                  officialTable(
                    d,
                    "model_b_unemployment_local_muni",
                    "model_b_unemployment_local_muni_verdict",
                  ),
                  m,
                ).map((r) => ({
                  model: m === "ridge" ? "ridge" : "gradient boosting",
                  ...r,
                })),
              )}
            />
            <h4 className="font-medium">Local against regional variable</h4>
            <AutoTable
              rows={officialTable(
                d,
                "model_b_unemployment_local_muni",
                "model_b_unemployment_local_muni_threeway",
              ).map((r) => ({
                model: r["model"],
                comparison: String(r["comparison"])
                  .replace("B local", "B (registered unemployed share)")
                  .replace("B regional", "B (regional unemployment rate)"),
                "average RMSE": fmt4(r["average RMSE"]),
                "comparison RMSE": fmt4(r["comparison RMSE"]),
                improvement: fmtPct(r["improvement"]),
                "rounds better": r["rounds better"],
                "p-value": fmtP(r["p-value"]),
              }))}
            />
          </div>
        </div>
      </details>
    </section>
  );
}

// ================================================================================================ interactive panel

function verdictLine(v: Verdict | null, label: string) {
  if (!v) return null;
  return {
    comparison: label,
    "average RMSE": fmt4(v.averageRmse),
    "comparison RMSE": fmt4(v.comparisonRmse),
    improvement: fmtPct(v.improvement),
    "rounds better": `${v.roundsBetter} of ${v.judgedRounds}`,
    "passes the success rule": v.passes ? "yes" : "no",
  };
}

function gbVerdictLine(v: VerdictSummary | undefined, label: string) {
  if (!v) return null;
  return {
    comparison: label,
    "average RMSE": fmt4(v["average RMSE"]),
    "comparison RMSE": fmt4(v["comparison RMSE"]),
    improvement: fmtPct(v.improvement),
    "rounds better": v["rounds better"],
    "passes the success rule": v.passes ? "yes" : "no",
  };
}

function errorsTable(e: Errors, cols: [string, string][]) {
  return [
    ...e.rounds.map((r) => ({
      round: String(r.round) + (r.round === 2026 ? " (final, not judged)" : ""),
      "training rows": r.trainRows,
      "test rows": r.testRows,
      ...Object.fromEntries(cols.map(([k, l]) => [l, fmt4(r.rmse[k])])),
    })),
    {
      round: "average of the judged rounds",
      "training rows": "",
      "test rows": "",
      ...Object.fromEntries(cols.map(([k, l]) => [l, fmt4(e.average[k])])),
    },
  ];
}

function Interactive({ d }: { d: DataBundle }) {
  const { spec } = useSpec();
  const run = useMemo(() => runForecast(d, spec, spec.variable), [d, spec]);
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Interactive panel (ridge, computed in your browser)</h2>
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-5 rounded-lg border border-border bg-card p-4 lg:sticky lg:top-12 lg:self-start">
          <ComponentControls data={d} level="regional" showWeights={false} />
          <p className="text-xs text-muted-foreground">
            The component choice changes the realised value, the simple reference and the inputs.
            The forecast index uses equal weights, as in the thesis.
          </p>
          <ForecastControls />
        </aside>
        <div className="min-w-0 space-y-6">
          {"error" in run ? (
            <p className="text-destructive">{run.error}</p>
          ) : (
            <Results d={d} r={run as ForecastRun} />
          )}
        </div>
      </div>
    </section>
  );
}

function Results({ d, r }: { d: DataBundle; r: ForecastRun }) {
  const [region, setRegion] = useState(d.cube.regions[0]);
  const hasB = !!r.errB;
  const roundsData = (hasB ? r.errB! : r.errA).rounds.map((x) => ({
    round: String(x.round),
    ref: x.rmse["ref"] ?? null,
    A: (hasB ? x.rmse["ridge_A"] : x.rmse["ridge"]) ?? null,
    ...(hasB ? { B: x.rmse["ridge"] ?? null } : {}),
  }));
  const bars = [
    { key: "ref", label: "simple reference", color: MODEL_COLOR.ref },
    { key: "A", label: "Model A (ridge)", color: MODEL_COLOR.modelA },
    ...(hasB
      ? [{ key: "B", label: `Model B (ridge): ${r.variable}`, color: MODEL_COLOR.modelB }]
      : []),
  ];
  const byRegion = errorsByRegion(
    hasB ? r.fcB! : r.fcA,
    hasB ? ["ref", "ridge_A", "ridge"] : ["ref", "ridge"],
  ).map((x) => ({
    round: x.round,
    region: x.region,
    forecasts: x.n,
    "simple reference": fmt4(x.rmse["ref"]),
    "Model A": fmt4(hasB ? x.rmse["ridge_A"] : x.rmse["ridge"]),
    ...(hasB ? { "Model B": fmt4(x.rmse["ridge"]) } : {}),
  }));
  const fc = (hasB ? r.fcB! : r.fcA).filter((f) => f.region === region).sort((a, b) => a.tp - b.tp);
  const fcData = fc.map((f) => ({
    period: i2q(f.tp),
    realised: f.y,
    reference: f.ref,
    A: hasB ? (f["ridge_A"] as number) : (f["ridge"] as number),
    ...(hasB ? { B: f["ridge"] as number } : {}),
  }));
  const gbA = gbRun(d, r.gbKeyA);
  const gbB = gbRun(d, r.gbKeyB);
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Components: {r.comps.join(", ")} (minimum {r.minC}) · horizon {r.horizon} · ridge α ={" "}
        {r.alpha} · Model B variable: {r.variable ? vLabel(r.variable) : "—"} (
        {hasB ? r.inputsB!.length : r.inputsA.length} inputs)
      </p>
      <ChartFrame
        title="RMSE by round — ridge"
        subtitle={
          hasB
            ? "Model B and Model A on the rows they share. Lower is better; 2026 is the final round, not judged."
            : "Lower is better; 2026 is the final round, not judged."
        }
        csv={roundsData}
        csvName="interactive_rmse_by_round"
        legend={bars.map((b) => ({ label: b.label, color: b.color }))}
        table={
          <AutoTable
            rows={errorsTable(
              hasB ? r.errB! : r.errA,
              hasB
                ? [
                    ["ref", "simple reference"],
                    ["ridge_A", "Model A"],
                    ["ridge", "Model B"],
                  ]
                : [
                    ["ref", "simple reference"],
                    ["ridge", "Model A"],
                  ],
            )}
          />
        }
      >
        <GroupedBars data={roundsData} xKey="round" bars={bars} yLabel="RMSE (0–1)" />
      </ChartFrame>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="mb-2 font-semibold">Success-rule verdict — ridge</h3>
        <AutoTable
          rows={
            [
              verdictLine(r.vA, "Model A vs simple reference"),
              verdictLine(r.vBA, "Model B vs Model A"),
              verdictLine(r.vBR, "Model B vs simple reference"),
            ].filter(Boolean) as Record<string, unknown>[]
          }
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Significance tests (Diebold–Mariano, Clark–West) are shown for the official run only,
          above.
        </p>
      </div>

      <ChartFrame
        title="RMSE by round and region — ridge"
        csv={byRegion}
        csvName="interactive_rmse_by_round_region"
        png={false}
      >
        <div className="max-h-[360px] overflow-auto">
          <AutoTable rows={byRegion} />
        </div>
      </ChartFrame>

      <ChartFrame
        title={`Forecasts against the realised value — ${region}`}
        subtitle={
          <span className="flex items-center gap-2">
            x axis: the quarter being forecast. All on the ruler of the forecast date.
            <select
              className="rounded-md border border-input bg-background px-2 py-0.5 text-sm"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              {d.cube.regions.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </span>
        }
        csv={fcData}
        csvName={`interactive_forecasts_${region}`}
        legend={[
          { label: "realised value", color: MODEL_COLOR.realised },
          { label: "simple reference", color: MODEL_COLOR.ref },
          { label: "Model A", color: MODEL_COLOR.modelA },
          ...(hasB ? [{ label: "Model B", color: MODEL_COLOR.modelB }] : []),
        ]}
      >
        <TimeChart
          data={fcData}
          episodes={false}
          yLabel="index on the ruler of t"
          series={[
            { key: "realised", label: "realised", color: MODEL_COLOR.realised },
            { key: "reference", label: "simple reference", color: MODEL_COLOR.ref, dash: true },
            { key: "A", label: "Model A", color: MODEL_COLOR.modelA },
            ...(hasB ? [{ key: "B", label: "Model B", color: MODEL_COLOR.modelB }] : []),
          ]}
        />
      </ChartFrame>

      {r.range && (
        <ChartFrame
          title="Was each round a fair test of the variable? Training range check"
          subtitle="Test values outside the range of the training values: a round far outside tests how the model extrapolates more than whether the variable matters. Diagnostic only."
          csv={r.range as unknown as Record<string, unknown>[]}
          csvName="interactive_training_range"
          png={false}
        >
          <AutoTable
            rows={r.range.map((x) => ({
              round: x.round,
              column: x.column,
              "training min": fmt4(x.trainMin),
              "training max": fmt4(x.trainMax),
              "test min": fmt4(x.testMin),
              "test max": fmt4(x.testMax),
              "test rows outside": `${x.outside} of ${x.testRows}`,
              "furthest outside (training SDs)":
                x.furthestSd === null ? "—" : x.furthestSd.toFixed(2),
            }))}
          />
        </ChartFrame>
      )}

      <GbPanel gbA={gbA} gbB={gbB} hasB={hasB} />
    </>
  );
}

function GbPanel({ gbA, gbB, hasB }: { gbA: GbRun | null; gbB: GbRun | null; hasB: boolean }) {
  const available = gbA && (!hasB || gbB);
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="mb-1 font-semibold">Gradient boosting — precomputed run</h3>
      {!available ? (
        <p className="text-sm text-muted-foreground">
          gradient boosting not available for this combination — ridge only
        </p>
      ) : (
        <>
          <p className="mb-2 text-sm text-muted-foreground">
            Run in Python with the official settings (depth 2, 200 trees, learning rate 0.05,
            subsample 0.8, min. 5 per leaf, seed 42); it does not depend on ridge α.
          </p>
          <AutoTable
            rows={
              [
                gbVerdictLine(gbA!.verdict_vs_ref, "Model A vs simple reference"),
                gbB ? gbVerdictLine(gbB.verdict_vs_model_a, "Model B vs Model A") : null,
                gbB ? gbVerdictLine(gbB.verdict_vs_ref, "Model B vs simple reference") : null,
              ].filter(Boolean) as Record<string, unknown>[]
            }
          />
          <div className="mt-3 overflow-x-auto">
            <AutoTable
              rows={toObjects<Row>((gbB ?? gbA)!.errors).map((x) => ({
                round: x["round"],
                "simple reference": fmt4(x["ref"]),
                ...(gbB
                  ? { "Model A": fmt4(x["gb_A"]), "Model B": fmt4(x["gb"]) }
                  : { "Model A": fmt4(x["gb"]) }),
                "test rows": x["test rows"] ?? "",
              }))}
            />
          </div>
        </>
      )}
    </div>
  );
}
