import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { Page, WithData } from "@/components/layout/Shell";
import type { DataBundle } from "@/engine/types";
import { runAllChecks } from "@/engine/validation";

// Hidden page (not in the navigation): the same comparisons as the Vitest suites, run in the browser.
export const Route = createFileRoute("/validation")({
  head: () => ({
    meta: [
      { title: "Validation · Portugal Housing Liquidity Tool" },
      { property: "og:title", content: "Validation · Portugal Housing Liquidity Tool" },
      {
        property: "og:description",
        content:
          "Validation checks comparing Portugal Housing Liquidity Tool calculations with official thesis results.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Validation checks comparing Portugal Housing Liquidity Tool calculations with official thesis results.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ValidationPage,
});

function ValidationPage() {
  return (
    <Page
      title="Validation"
      intro="The engine of this app against the official outputs of the thesis, run now in your browser: maximum absolute difference and tolerance of each comparison."
    >
      <WithData>{(d) => <Checks d={d} />}</WithData>
    </Page>
  );
}

function Checks({ d }: { d: DataBundle }) {
  const checks = useMemo(() => runAllChecks(d), [d]);
  const ok = checks.every((c) => c.pass);
  return (
    <div className="space-y-3">
      <p className={`text-lg font-semibold ${ok ? "text-[#006c10]" : "text-destructive"}`}>
        {ok ? "✓ All comparisons within tolerance" : "✗ Some comparisons failed"} (
        {checks.filter((c) => c.pass).length} of {checks.length})
      </p>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            {["", "comparison", "values compared", "max |difference|", "tolerance"].map((h) => (
              <th key={h} className="border-b border-border px-2 py-1 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {checks.map((c) => (
            <tr key={c.id} className="odd:bg-muted/40">
              <td className="px-2 py-1">{c.pass ? "✓ pass" : "✗ FAIL"}</td>
              <td className="px-2 py-1">{c.label}</td>
              <td className="px-2 py-1 tabular-nums">{c.compared}</td>
              <td className="px-2 py-1 tabular-nums">{c.maxAbsDiff.toExponential(2)}</td>
              <td className="px-2 py-1 tabular-nums">{c.tolerance}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
