import type { Records } from "./types";

/** Quarter "2017Q4" <-> integer year*4 + (q-1), so that t + h is integer addition. */
export const q2i = (p: string): number => {
  const m = /^(\d{4})Q([1-4])$/.exec(p);
  if (!m) throw new Error(`not a quarter: ${p}`);
  return Number(m[1]) * 4 + Number(m[2]) - 1;
};
export const i2q = (i: number): string => `${Math.floor(i / 4)}Q${(i % 4) + 1}`;
export const yearOf = (i: number): number => Math.floor(i / 4);

export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** {columns, rows} -> array of objects. */
export function toObjects<T = Record<string, string | number | boolean | null>>(r: Records): T[] {
  return r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])) as T);
}

export function mean(xs: number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

export function rmse(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i]! - b[i]!) ** 2;
  return Math.sqrt(s / a.length);
}

/** pandas Series.std(): ddof = 1. */
export function stdSample(xs: number[]): number {
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) ** 2;
  return Math.sqrt(s / (xs.length - 1));
}

export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const cols = columns ?? (rows.length ? Object.keys(rows[0]!) : []);
  const esc = (v: unknown) => {
    if (v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v))) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
