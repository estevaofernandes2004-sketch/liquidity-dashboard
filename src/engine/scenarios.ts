// Scenarios (section 7 of the Model B notebooks, ridge part) and the training-range check (section 6).
import { fitRidge } from "./ridge";
import { complete, RULES, splitRound } from "./rounds";
import type { TableRow } from "./table";
import { isNum, stdSample } from "./util";

export const SHOCKS = [-2, -1, 0, 1, 2];

export interface ScenarioResult {
  date: number; // the scenario date (latest forecast date with every input except fwd)
  sd: number; // SD of fwd in the training rows (pandas std, ddof = 1)
  trainMin: number;
  trainMax: number;
  nTrain: number;
  rows: {
    shock: number;
    fwd: number;
    outside: boolean;
    region: string;
    ref: number;
    ridge: number;
    change: number;
  }[];
}

/** Final-round model; fwd_<var> set to 0, ±1 and ±2 SD of its training values; chg_<var> at its observed value. */
export function scenarios(
  table: TableRow[],
  inputs: string[],
  variable: string,
  horizon: number,
  alpha = RULES.ridgeAlpha,
): ScenarioResult | null {
  const FWD = `fwd_${variable}`;
  const d = complete(table, inputs);
  const { train } = splitRound(d, RULES.finalYear, horizon);
  if (train.length < RULES.minTrain) return null;
  const fit = fitRidge(
    train.map((r) => inputs.map((c) => r.x[c] as number)),
    train.map((r) => r.target as number),
    alpha,
  );
  const f = train.map((r) => r.x[FWD] as number);
  const sd = stdSample(f);
  const lo = Math.min(...f);
  const hi = Math.max(...f);
  const baseCols = inputs.filter((c) => c !== FWD);
  const baseRows = table.filter((r) => isNum(r.ref) && baseCols.every((c) => isNum(r.x[c])));
  if (!baseRows.length) return null;
  const tLast = Math.max(...baseRows.map((r) => r.t));
  const base = baseRows.filter((r) => r.t === tLast);
  const rows: ScenarioResult["rows"] = [];
  const zero: Record<string, number> = {};
  for (const k of SHOCKS) {
    const v = k * sd;
    const pred = fit.predict(
      base.map((r) => inputs.map((c) => (c === FWD ? v : (r.x[c] as number)))),
    );
    base.forEach((r, i) => {
      if (k === 0) zero[r.region] = pred[i]!;
      rows.push({
        shock: k,
        fwd: v,
        outside: !(lo <= v && v <= hi),
        region: r.region,
        ref: r.ref as number,
        ridge: pred[i]!,
        change: NaN,
      });
    });
  }
  for (const r of rows) r.change = r.ridge - (zero[r.region] ?? NaN);
  return { date: tLast, sd, trainMin: lo, trainMax: hi, nTrain: train.length, rows };
}

export interface RangeRow {
  round: number;
  column: string;
  trainingDates: number;
  trainMin: number;
  trainMax: number;
  testMin: number;
  testMax: number;
  outside: number;
  testRows: number;
  shareOutside: number;
  furthestSd: number | null;
}

/** Training range against test values, per round and column, on the rows the rounds use (describes the rounds only). */
export function trainingRange(
  table: TableRow[],
  inputs: string[],
  cols: string[],
  horizon: number,
): RangeRow[] {
  const d = complete(table, inputs);
  const out: RangeRow[] = [];
  for (const year of [...RULES.roundYears, RULES.finalYear]) {
    const { train, test } = splitRound(d, year, horizon);
    if (train.length < RULES.minTrain || !test.length) continue;
    for (const c of cols) {
      const tr = train.map((r) => r.x[c] as number);
      const te = test.map((r) => r.x[c] as number);
      const lo = Math.min(...tr);
      const hi = Math.max(...tr);
      const sd = stdSample(tr);
      const gap = te.map((v) => Math.max(lo - v, v - hi, 0));
      const outside = gap.filter((g) => g > 0).length;
      out.push({
        round: year,
        column: c,
        trainingDates: new Set(train.map((r) => r.t)).size,
        trainMin: lo,
        trainMax: hi,
        testMin: Math.min(...te),
        testMax: Math.max(...te),
        outside,
        testRows: te.length,
        shareOutside: outside / te.length,
        furthestSd: sd > 0 ? Math.max(...gap) / sd : null,
      });
    }
  }
  return out;
}
