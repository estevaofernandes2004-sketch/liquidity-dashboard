import type { DataBundle, Records } from "@/engine/types";
import { toObjects } from "@/engine/util";

export type Row = Record<string, string | number | boolean | null>;

/** A saved table of the official run (ml_official.json). */
export function officialTable(d: DataBundle, group: string, name: string): Row[] {
  const g = d.ml[group] as Record<string, Records> | undefined;
  if (!g?.[name]) return [];
  return toObjects<Row>(g[name]);
}

export const fmtP = (p: unknown) =>
  typeof p !== "number" ? "—" : p < 1e-4 ? "<0.0001" : p.toFixed(4);
export const fmtPct = (x: unknown) =>
  typeof x !== "number" ? "—" : `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;
export const fmt4 = (x: unknown) => (typeof x !== "number" ? "—" : x.toFixed(4));
