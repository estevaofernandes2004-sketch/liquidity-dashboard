import { createFileRoute, Link } from "@tanstack/react-router";

import { Note, Page, WithData } from "@/components/layout/Shell";
import { ChartFrame } from "@/components/viz/ChartFrame";
import { TimeChart } from "@/components/viz/TimeChart";
import type { DataBundle } from "@/engine/types";
import { MAINLAND_COLOR, regionColor } from "@/lib/palette";

export const Route = createFileRoute("/overview")({
  head: () => ({
    meta: [
      { title: "Overview · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Overview · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content: "The mainland housing liquidity risk index and the latest quarter of each region.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content: "The mainland housing liquidity risk index and the latest quarter of each region.",
      },
    ],
  }),
  component: Overview,
});

function Overview() {
  return (
    <Page
      title="Overview"
      intro="How easy is it to sell a home in mainland Portugal, and where is it getting harder? The index combines five liquidity measures into one number per region and quarter, from 0 (most liquid) to 1 (least liquid). Everything on this page is the full-window index of the thesis specification."
    >
      <WithData>{(d) => <OverviewBody d={d} />}</WithData>
    </Page>
  );
}

function OverviewBody({ d }: { d: DataBundle }) {
  const periods = d.official.periods;
  const reg = d.official.full_window.regional;
  const mainland = d.official.full_window.mainland;
  const data = periods.map((p, i) => ({ period: p, Mainland: mainland[i] ?? null }));
  const last = periods.length - 1;
  const latest = d.scores.regional.units.map((r) => {
    const v = reg[r]?.[last] ?? null;
    const yearBefore = reg[r]?.[last - 4] ?? null;
    return {
      region: r,
      value: v,
      change: v !== null && yearBefore !== null ? v - yearBefore : null,
    };
  });
  return (
    <div className="space-y-6">
      <ChartFrame
        title="Mainland index, full window"
        subtitle="Transaction-weighted mean of the five regions. Shaded: Covid 2020 and the 2022–23 rate rise. Dashed line: the flag threshold, 0.5."
        csv={data.map((r) => ({ period: r.period, mainland_index: r.Mainland }))}
        csvName="mainland_index_full_window"
        legend={[{ label: "Mainland index", color: MAINLAND_COLOR }]}
      >
        <TimeChart
          data={data}
          series={[{ key: "Mainland", label: "Mainland", color: MAINLAND_COLOR }]}
          refLine={{ y: 0.5, label: "flag 0.5" }}
        />
      </ChartFrame>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Latest quarter, {periods[last]}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {latest.map((l) => (
            <div key={l.region} className="rounded-lg border border-border bg-card p-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <span
                  className="inline-block size-3 rounded-sm"
                  style={{ background: regionColor(l.region) }}
                />
                {l.region}
              </div>
              <div className="mt-1 text-3xl font-semibold tabular-nums text-foreground">
                {l.value === null ? "—" : l.value.toFixed(2)}
              </div>
              <div className="text-sm text-muted-foreground">
                {l.value === null
                  ? "no score"
                  : l.value > 0.5
                    ? "above 0.5: flagged"
                    : "at or below 0.5"}
                {l.change !== null &&
                  ` · ${l.change >= 0 ? "+" : "−"}${Math.abs(l.change).toFixed(2)} on a year before`}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Note>
        <p className="mb-2 font-semibold">How to read the index: the ruler</p>
        <p className="mb-2">
          Each of the five components (absorption time, % of listings repriced, revision rate,
          discount and turnover) is placed on a <b>ruler</b>: all region-quarters of the study
          window, 2015Q1–2026Q2. A component's score is the share of the ruler that is more liquid
          than it (the mid-ECDF), so 0.3 means that 30% of all region-quarters were more liquid. The
          index is the mean of the component scores, when at least four of the five exist. Because
          every region is measured with the same ruler, levels can be compared across regions and
          over time.
        </p>
        <p>
          A value above 0.5 (the middle of the ruler) is <b>flagged</b>. The ruler is the whole
          window, so this is a description of the past and uses later data; the forecasting pages
          use the ruler known at each date instead. Explore other components, weights and
          municipalities in the{" "}
          <Link to="/explorer" className="underline">
            index explorer
          </Link>
          .
        </p>
      </Note>
    </div>
  );
}
