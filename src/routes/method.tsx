import { createFileRoute, Link } from "@tanstack/react-router";

import { Page, WithData } from "@/components/layout/Shell";
import { AutoTable } from "@/components/viz/ChartFrame";
import type { DataBundle } from "@/engine/types";

export const Route = createFileRoute("/method")({
  head: () => ({
    meta: [
      { title: "Method & data · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Method & data · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content:
          "Sources, rules, naming and the data manifest of the Liquidity Risk Index dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Sources, rules, naming and the data manifest of the Liquidity Risk Index dashboard.",
      },
    ],
  }),
  component: MethodPage,
});

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-2 text-xl font-semibold text-foreground">{children}</h2>;
}

function MethodPage() {
  return (
    <Page title="Method & data">
      <div className="max-w-4xl space-y-4 text-base leading-relaxed text-foreground">
        <H>Sources</H>
        <AutoTable
          rows={[
            {
              source: "Confidencial Imobiliário (SIR – Sistema de Informação Residencial)",
              content:
                "Listings and sales by region and municipality: absorption time, % of listings repriced, revision rate, discount",
              "in this app": "component scores only",
            },
            {
              source: "INE",
              content: "Housing transactions, completed dwellings, dwelling stock; unemployment",
              "in this app":
                "turnover score; four-quarter transactions as mainland weights; unemployment changes",
            },
            {
              source: "BPstat (Banco de Portugal)",
              content:
                "Rate on new housing-loan contracts (12748362) and on new operations (12533735); direct investment in Portuguese real estate (12565842)",
              "in this app":
                "changes of the rate (fwd, chg); foreign demand: 100 × log of the four-quarter sum, its changes (fwd, chg)",
            },
            {
              source: "ECB",
              content:
                "6-month Euribor; Bank Lending Survey, credit standards for housing loans (net percentage)",
              "in this app":
                "changes of the rate (fwd, chg); credit standards: mean of the balances (fwd: t+1..t+4, chg: t−3..t), each value assigned to the quarter before its ECB label",
            },
          ]}
        />

        <p>
          The tool contains index and component scores derived from the source data; raw source
          values are not included.
        </p>

        <H>The index</H>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <b>Components</b> (sign: + means a higher value is less liquid): absorption time (+), %
            repriced (+), revision rate (−), discount (−), turnover (−). Municipalities have the
            first four (INE does not publish transactions by municipality).
          </li>
          <li>
            <b>Ruler and score.</b> Each component is placed on a ruler, a set of reference values,
            with the mid-ECDF: score = (#ruler &lt; x + #ruler ≤ x) / (2·#ruler), from 0 (most
            liquid) to 1 (least liquid).
          </li>
          <li>
            <b>Full-window index</b> — the index on every page except forecasting: ruler = all units
            of the level, 2015Q1–2026Q2. Equal weights; at least 4 of 5 components regionally and 3
            of 4 municipally; blanks are never filled. In the explorer, a choice of k components
            needs at least k − 1 by default.
          </li>
          <li>
            <b>Mainland index</b>: mean of the five regions weighted by their INE transactions over
            the last four quarters, renormalised over the regions with a value.
          </li>
          <li>
            <b>Municipal sets</b>: all mainland municipalities on one national ruler; and the{" "}
            <b>dense set</b>, the 43 municipalities of SIR AM Lisboa, AM Porto and Algarve, on their
            own pooled ruler.
          </li>
          <li>
            <b>Flag</b>: index above 0.5, the middle of the ruler. <b>Breadth</b>: share of a
            region's scored municipalities above the flag.
          </li>
          <li>
            <b>SIR old borders</b>: until 2019Q4, SIR's Centro and Alentejo used the old borders
            (Lezíria do Tejo in Alentejo); those quarters are marked.
          </li>
        </ul>

        <H>Forecasting</H>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Every forecast uses the ruler known at the forecast date t (all region-quarters from
            2015Q1 to t), so no model sees later data. The <b>realised value</b> is the index of t+4
            scored on the ruler of t; the <b>simple reference</b> is the index at t on that same
            ruler (no change).
          </li>
          <li>
            <b>Model A</b>: 10 inputs, the score of each component at t and its change since t−4.{" "}
            <b>Model B</b> adds one variable as two columns: fwd (its change during the forecast
            year, a conditional forecast) and chg (its change in the year before). The thesis has
            four Model B variables: foreign demand and credit standards (António Santos), mortgage
            rate and unemployment (Estêvão Fernandes).
          </li>
          <li>
            Ridge (α = 1, inputs standardised on the training rows) and gradient boosting (depth 2,
            200 trees, learning rate 0.05, subsample 0.8, min. 5 per leaf, seed 42), fitted on the
            logit of the target clipped to [0.01, 0.99]; no tuning.
          </li>
          <li>
            Rounds: one per target year 2022–2025 (judged) and 2026 (final, not judged); each trains
            from scratch only on answers known before its first forecast date, and needs at least 40
            training rows.
          </li>
          <li>
            <b>Success rule</b>: average RMSE over the four judged rounds at least 10% below the
            comparison, and lower in at least 3 of the 4 rounds. Model B is compared with Model A
            and with the simple reference, on the rows they share.
          </li>
          <li>
            Ridge is recomputed in the browser and reproduces the thesis to machine precision (see
            the data manifest below). Gradient boosting and the significance tests come from the
            official run or from runs precomputed with the same code.
          </li>
        </ul>

        <H>Naming</H>
        <p>
          "full-window index", "mainland index", "ruler"; "simple reference", "realised value",
          "no-shock scenario"; "Model A" and "Model B". The municipal variable of Part III of the
          unemployment notebook is the number of registered unemployed as a share of the population
          aged 15 to 64.
        </p>
      </div>
      <WithData>{(d) => <Manifest d={d} />}</WithData>
      <section className="mt-8 max-w-4xl space-y-3 text-base leading-relaxed text-foreground">
        <H>How this tool was built</H>
        <p>
          The tool was built by the authors with AI assistance. The application was developed with
          Claude Code (Anthropic), from the thesis code and data, and is hosted and published with
          Lovable. The data shown is exported from the thesis notebooks by a dedicated export
          notebook; no figure is entered by hand. Every calculation in the tool reproduces the
          thesis code: the default view matches the thesis results exactly, which is checked by
          automated tests and by a{" "}
          <Link to="/validation" className="underline underline-offset-2">
            validation page
          </Link>
          . Gradient-boosting results and significance tests come from runs precomputed with the
          thesis code.
        </p>
      </section>
    </Page>
  );
}

function Manifest({ d }: { d: DataBundle }) {
  const m = d.manifest;
  return (
    <section className="space-y-3">
      <H>Data manifest</H>
      <p className="text-sm text-muted-foreground">
        Generated {m.generated} by <code>liquidity_risk_index/export_dashboard_data.ipynb</code>{" "}
        with{" "}
        {Object.entries(m.versions)
          .map(([k, v]) => `${k} ${v}`)
          .join(", ")}
        . Thesis commit: {m.thesis_commit ?? `not recorded — ${m.thesis_commit_note}`}
      </p>
      <h3 className="font-medium">Files of this app</h3>
      <AutoTable
        rows={Object.entries(m.files).map(([f, v]) => ({
          file: `public/data/${f}`,
          size: `${(v.bytes / 1024).toFixed(0)} KB`,
        }))}
      />
      <h3 className="font-medium">Checks run by the export</h3>
      <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">
        {JSON.stringify(m.checks, null, 2)}
      </pre>
      <h3 className="font-medium">Source files read, with SHA-256</h3>
      <div className="max-h-96 overflow-auto">
        <AutoTable
          rows={Object.entries(m.sources_read).map(([f, h]) => ({ file: f, "SHA-256": h }))}
        />
      </div>
    </section>
  );
}
