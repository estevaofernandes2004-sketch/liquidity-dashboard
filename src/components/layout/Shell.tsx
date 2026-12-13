import { Link } from "@tanstack/react-router";
import { BadgeCheck, FlaskConical, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useData } from "@/lib/data";
import { useSpec } from "@/lib/spec";
import type { DataBundle } from "@/engine/types";

const NAV = [
  { to: "/overview", label: "Overview" },
  { to: "/explorer", label: "Index explorer" },
  { to: "/components", label: "Components" },
  { to: "/forecasting", label: "Forecasting" },
  { to: "/scenarios", label: "Scenarios" },
  { to: "/method", label: "Method & data" },
] as const;

/** The Nova SBE logo, used as supplied (public/brand/). */
export const LOGO_SRC = "/brand/nova-sbe-logo.png";

export const RULER_NOTE =
  "Forecasts are scored on the ruler known at the time of the forecast, so their level is not directly comparable with the index shown on the other pages.";

export const EXPLORATORY_TEXT =
  "Exploratory run — not a thesis result. The thesis specification was fixed before results were seen.";

export function SpecStatus() {
  const { official, reset } = useSpec();
  if (official)
    return (
      <div className="border-b border-border bg-muted/50">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1.5 text-sm text-foreground">
          <BadgeCheck className="size-4 text-[#006c10]" aria-hidden />
          <span className="font-medium">Official specification</span>
          <span className="text-muted-foreground">— the thesis results</span>
        </div>
      </div>
    );
  return (
    <div role="status" className="sticky top-0 z-20 border-b border-[#d28e05] bg-[#fff4d6]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2 text-sm text-[#191919]">
        <FlaskConical className="size-4" aria-hidden />
        <span className="font-semibold">{EXPLORATORY_TEXT}</span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={reset}>
          <RotateCcw className="size-4" /> Reset to official
        </Button>
      </div>
    </div>
  );
}

export function Header() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link
          to="/"
          className="flex items-center gap-3 text-lg font-semibold tracking-tight text-foreground"
        >
          <img src={LOGO_SRC} alt="Nova SBE" className="h-9 w-auto" />
          <span>Portugal Housing Liquidity Tool</span>
        </Link>
        <nav className="flex flex-wrap gap-1" aria-label="Pages">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              activeProps={{ className: "bg-muted text-foreground font-medium" }}
              activeOptions={{ exact: true }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function Page({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {intro && <div className="mt-1 max-w-4xl text-base text-muted-foreground">{intro}</div>}
      </div>
      {children}
    </main>
  );
}

/** Renders children once the data files are loaded (in the browser). */
export function WithData({ children }: { children: (d: DataBundle) => ReactNode }) {
  const q = useData();
  if (q.isError)
    return <p className="text-destructive">Could not load the data: {String(q.error)}</p>;
  if (!q.data) return <p className="text-muted-foreground">Loading data…</p>;
  return <>{children(q.data)}</>;
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border-l-4 border-[#257de0] bg-[#eef5fd] px-4 py-3 text-sm text-foreground">
      {children}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-10 border-t border-border">
      <div className="mx-auto max-w-7xl px-4 py-4 text-xs text-muted-foreground">
        Nova SBE Field Lab thesis —{" "}
        <i>A Machine Learning-Based Real Estate Liquidity Risk Index for Portugal</i>. Study window
        2015Q1–2026Q2, mainland Portugal. Sources: SIR/Confidencial Imobiliário (component scores
        only), INE, BPstat, ECB.
      </div>
    </footer>
  );
}
