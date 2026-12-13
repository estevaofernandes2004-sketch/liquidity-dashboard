import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  FlaskConical,
  LineChart,
  Map as MapIcon,
  SlidersHorizontal,
} from "lucide-react";
import type { ReactNode } from "react";

import { LOGO_SRC } from "@/components/layout/Shell";

// The home route ships no og:image, so serve-time hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content:
          "How easily do homes sell in mainland Portugal, region by region, from 2015 to 2026? A tool built on a housing liquidity index (Nova SBE Field Lab thesis).",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "How easily do homes sell in mainland Portugal, region by region, from 2015 to 2026? A tool built on a housing liquidity index (Nova SBE Field Lab thesis).",
      },
    ],
  }),
  component: Landing,
});

/** Shown near the forecasting card. Checked against ml_official.json: no Model B passes against both comparisons. */
const FORECAST_NOTE =
  'In the thesis\'s main (regional) results, no forecasting model beat the simple "no change" forecast by the margin fixed in advance. The tool shows these results as they are.';

function Landing() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      {/* cover */}
      <section className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-3xl space-y-5">
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Portugal Housing Liquidity Tool
          </h1>
          <p className="text-xl leading-relaxed text-muted-foreground sm:text-2xl">
            How easily do homes sell in mainland Portugal, region by region, from 2015 to 2026?
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/overview"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-base font-medium text-primary-foreground hover:bg-primary/90"
            >
              Open the tool <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              to="/method"
              className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-5 py-3 text-base font-medium text-foreground hover:bg-muted"
            >
              <BookOpen className="size-4" aria-hidden /> Method &amp; data
            </Link>
          </div>
        </div>
        <img
          src={LOGO_SRC}
          alt="Nova SBE"
          className="h-24 w-auto self-start md:h-32 md:self-center"
        />
      </section>

      {/* what it is */}
      <section className="mt-12 max-w-4xl space-y-3">
        <h2 className="text-2xl font-semibold text-foreground">What it is</h2>
        <p className="text-lg leading-relaxed text-foreground">
          A tool built on a housing liquidity index for mainland Portugal. The index combines five
          market signals: time to sell, share of listings repriced, size of asking-price revisions,
          discount from asking to sale price, and turnover (sales as a share of the housing stock).
          Each signal is scored against a common ruler, and the scores are averaged into one number
          from 0 (most liquid) to 1 (least liquid). It covers the five mainland regions, the
          mainland as a whole, and municipalities.
        </p>
      </section>

      {/* what you can do */}
      <section className="mt-12 space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">What you can do</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card
            to="/explorer"
            icon={<MapIcon className="size-5" aria-hidden />}
            title="Explore the index"
            text="Compare regions and municipalities over time, and see which signals drive the index."
            extra={
              <Link to="/components" className="text-sm underline underline-offset-2">
                See the signals one by one
              </Link>
            }
          />
          <Card
            to="/explorer"
            hash="design"
            icon={<SlidersHorizontal className="size-5" aria-hidden />}
            title="Test the design"
            text="Choose which signals enter the index and how they are weighted, and see what changes."
          />
          <Card
            to="/forecasting"
            icon={<LineChart className="size-5" aria-hidden />}
            title="Forecasting"
            text="See whether liquidity one year ahead can be forecast, from liquidity alone (Model A) and with macroeconomic and credit conditions added (Model B)."
            extra={
              <p className="rounded-md border-l-4 border-[#257de0] bg-[#eef5fd] px-3 py-2 text-sm text-foreground">
                {FORECAST_NOTE}
              </p>
            }
          />
          <Card
            to="/scenarios"
            icon={<FlaskConical className="size-5" aria-hidden />}
            title="Scenarios"
            text="See how the forecast responds to a shock in mortgage rates, unemployment, foreign demand or credit standards."
          />
        </div>
      </section>

      {/* how to read it */}
      <section className="mt-12 max-w-4xl space-y-3">
        <h2 className="text-2xl font-semibold text-foreground">How to read it</h2>
        <ul className="list-disc space-y-1 pl-6 text-lg text-foreground">
          <li>0 = most liquid, 1 = least liquid.</li>
          <li>The default view reproduces the thesis results (“Official specification”).</li>
          <li>Any change you make is marked “Exploratory — not a thesis result”.</li>
        </ul>
      </section>

      {/* credits */}
      <section className="mt-12 border-t border-border pt-6 text-base text-muted-foreground">
        <p>
          This tool is a by-product of the master's thesis written by Estêvão Fernandes and António
          Santos at Nova SBE (Field Lab), under the supervision of Miguel Matos.
        </p>
        <p>
          Nova SBE Field Lab thesis,{" "}
          <i>A Machine Learning-Based Real Estate Liquidity Risk Index for Portugal</i>.
        </p>
        <p>Authors: Estêvão Fernandes and António Santos. Advisor: Miguel Matos.</p>
        <p>
          Data: INE, Confidencial Imobiliário (SIR – Sistema de Informação Residencial), Banco de
          Portugal (BPstat), ECB.
        </p>
      </section>
    </main>
  );
}

function Card({
  to,
  hash,
  icon,
  title,
  text,
  extra,
}: {
  to: "/explorer" | "/forecasting" | "/scenarios";
  hash?: string;
  icon: ReactNode;
  title: string;
  text: string;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
      <Link
        to={to}
        {...(hash ? { hash } : {})}
        className="group flex items-center gap-2 text-xl font-semibold text-foreground"
      >
        {icon}
        <span className="group-hover:underline group-hover:underline-offset-4">{title}</span>
        <ArrowRight className="size-4 opacity-60" aria-hidden />
      </Link>
      <p className="text-base leading-relaxed text-foreground">{text}</p>
      {extra}
    </div>
  );
}
