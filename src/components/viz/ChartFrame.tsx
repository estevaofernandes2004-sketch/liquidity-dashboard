import { Download, Table2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { toCsv } from "@/engine/util";

export interface LegendItem {
  label: string;
  color: string;
  dash?: boolean;
}

function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Draw the chart's SVG, its title and its legend on a white canvas and save it as a PNG. */
async function exportPng(
  svg: SVGSVGElement,
  title: string,
  legend: LegendItem[],
  filename: string,
) {
  const { width, height } = svg.getBoundingClientRect();
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("style", "font-family: Inter, Arial, sans-serif; font-size: 12px");
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(clone));
  await img.decode();
  const scale = 2;
  const top = 36;
  const legendRows = legend.length ? Math.ceil(legend.length / 4) : 0;
  const bottom = legendRows * 22 + (legendRows ? 10 : 0);
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = (height + top + bottom) * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height + top + bottom);
  ctx.fillStyle = "#191919";
  ctx.font = "600 15px Inter, Arial, sans-serif";
  ctx.fillText(title, 8, 22);
  ctx.drawImage(img, 0, top, width, height);
  ctx.font = "12px Inter, Arial, sans-serif";
  legend.forEach((l, i) => {
    const x = 8 + (i % 4) * Math.max(160, width / 4);
    const y = top + height + 18 + Math.floor(i / 4) * 22;
    ctx.fillStyle = l.color;
    ctx.fillRect(x, y - 8, 14, 4);
    ctx.fillStyle = "#191919";
    ctx.fillText(l.label, x + 20, y - 2);
  });
  canvas.toBlob((b) => b && download(b, filename), "image/png");
}

export function ChartFrame({
  title,
  subtitle,
  csv,
  csvName,
  legend = [],
  children,
  note,
  table,
  png = true,
}: {
  title: string;
  subtitle?: ReactNode;
  csv: Record<string, unknown>[];
  csvName: string;
  legend?: LegendItem[];
  children: ReactNode;
  note?: ReactNode;
  table?: ReactNode;
  png?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [showTable, setShowTable] = useState(false);
  const slug = csvName.replace(/[^a-z0-9_-]+/gi, "_").toLowerCase();
  return (
    <figure className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <figcaption className="text-base font-semibold text-foreground">{title}</figcaption>
          {subtitle && <div className="text-sm text-muted-foreground">{subtitle}</div>}
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowTable((s) => !s)}
            aria-pressed={showTable}
          >
            <Table2 className="size-4" /> {showTable ? "Chart" : "Table"}
          </Button>
          {png && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const svg = ref.current?.querySelector(
                  "svg.chart-svg, svg.recharts-surface",
                ) as SVGSVGElement | null;
                if (svg) void exportPng(svg, title, legend, `${slug}.png`);
              }}
              disabled={showTable}
            >
              <Download className="size-4" /> PNG
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => download(new Blob([toCsv(csv)], { type: "text/csv" }), `${slug}.csv`)}
          >
            <Download className="size-4" /> CSV
          </Button>
        </div>
      </div>
      {showTable ? (
        <div className="max-h-[480px] overflow-auto">{table ?? <AutoTable rows={csv} />}</div>
      ) : (
        <>
          <div ref={ref}>{children}</div>
          {legend.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground">
              {legend.map((l) => (
                <li key={l.label} className="flex items-center gap-2">
                  <span
                    className="inline-block h-1 w-4 rounded"
                    style={{
                      background: l.dash
                        ? `repeating-linear-gradient(90deg, ${l.color} 0 4px, transparent 4px 7px)`
                        : l.color,
                    }}
                  />
                  {l.label}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </figure>
  );
}

const fmt = (v: unknown) =>
  typeof v === "number"
    ? Number.isInteger(v)
      ? String(v)
      : v.toFixed(4)
    : v === null || v === undefined
      ? ""
      : String(v);

export function AutoTable({
  rows,
  columns,
}: {
  rows: Record<string, unknown>[];
  columns?: string[];
}) {
  const cols = columns ?? (rows.length ? Object.keys(rows[0]!) : []);
  return (
    <table className="w-full border-collapse text-sm">
      <thead className="sticky top-0 bg-card">
        <tr>
          {cols.map((c) => (
            <th
              key={c}
              className="border-b border-border px-2 py-1 text-left font-medium text-muted-foreground"
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="odd:bg-muted/40">
            {cols.map((c) => (
              <td key={c} className="px-2 py-1 tabular-nums">
                {fmt(r[c])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
