// Rounds, errors and the success rule, as ml_v4.split_round / run_rounds (ridge part) / errors / verdict.
import { fitRidge } from "./ridge";
import type { TableRow } from "./table";
import { isNum, mean, q2i, rmse, yearOf } from "./util";

export const RULES = {
  roundYears: [2022, 2023, 2024, 2025],
  finalYear: 2026,
  minTrain: 40,
  ridgeAlpha: 1,
  successMargin: 0.1,
  successRounds: 3,
};

export interface Forecast {
  round: number;
  region: string;
  t: number;
  tp: number;
  ref: number;
  y: number;
  nTrain: number;
  ridge: number;
  ridge_A?: number;
}

/** A model's forecast column by name (ref, ridge, ridge_A). */
export const val = (f: Forecast, m: string): number =>
  (f as unknown as Record<string, number>)[m] ?? NaN;

/** Complete rows only (table.dropna(subset=[*inputs, "ref", "target"])). */
export const complete = (rows: TableRow[], inputs: string[]) =>
  rows.filter((r) => isNum(r.ref) && isNum(r.target) && inputs.every((c) => isNum(r.x[c])));

/** Round `year`: test = rows whose target quarter is in `year`; training = rows whose target quarter is before the
 * first forecast date of the round (year Q1 − horizon). An empty test leaves the training empty too. */
export function splitRound(
  rows: TableRow[],
  year: number,
  horizon: number,
): { train: TableRow[]; test: TableRow[] } {
  const test = rows.filter((r) => yearOf(r.tp) === year);
  if (!test.length) return { train: [], test };
  const first = q2i(`${year}Q1`) - horizon;
  return { train: rows.filter((r) => r.tp < first), test };
}

const matrix = (rows: TableRow[], inputs: string[]) =>
  rows.map((r) => inputs.map((c) => r.x[c] as number));

export function runRounds(
  table: TableRow[],
  inputs: string[],
  horizon: number,
  alpha = RULES.ridgeAlpha,
): Forecast[] {
  const d = complete(table, inputs);
  const out: Forecast[] = [];
  for (const year of [...RULES.roundYears, RULES.finalYear]) {
    const { train, test } = splitRound(d, year, horizon);
    if (train.length < RULES.minTrain || !test.length) continue;
    const fit = fitRidge(
      matrix(train, inputs),
      train.map((r) => r.target as number),
      alpha,
    );
    const pred = fit.predict(matrix(test, inputs));
    test.forEach((r, i) =>
      out.push({
        round: year,
        region: r.region,
        t: r.t,
        tp: r.tp,
        ref: r.ref as number,
        y: r.target as number,
        ridge: pred[i]!,
        nTrain: train.length,
      }),
    );
  }
  return out;
}

export interface RoundError {
  round: number;
  rmse: Record<string, number>;
  testRows: number;
  trainRows: number;
}

export interface Errors {
  rounds: RoundError[];
  average: Record<string, number>; // over the judged rounds present
}

export function errors(fc: Forecast[], models: string[]): Errors {
  const byRound = new Map<number, Forecast[]>();
  for (const f of fc) byRound.set(f.round, [...(byRound.get(f.round) ?? []), f]);
  const rounds = [...byRound.keys()]
    .sort((a, b) => a - b)
    .map((round) => {
      const g = byRound.get(round)!;
      const y = g.map((f) => f.y);
      return {
        round,
        rmse: Object.fromEntries(
          models.map((m) => [
            m,
            rmse(
              y,
              g.map((f) => val(f, m)),
            ),
          ]),
        ),
        testRows: g.length,
        trainRows: g[0]!.nTrain,
      };
    });
  const judged = rounds.filter((r) => RULES.roundYears.includes(r.round));
  return {
    rounds,
    average: Object.fromEntries(models.map((m) => [m, mean(judged.map((r) => r.rmse[m] ?? NaN))])),
  };
}

export interface Verdict {
  model: string;
  against: string;
  averageRmse: number;
  comparisonRmse: number;
  improvement: number;
  roundsBetter: number;
  judgedRounds: number;
  passes: boolean;
}

/** The success rule fixed in advance: average RMSE at least 10% below the comparison, lower in at least 3 of the 4
 * judged rounds, and all four judged rounds run. */
export function verdict(err: Errors, model: string, against: string): Verdict {
  const judged = err.rounds.filter((r) => RULES.roundYears.includes(r.round));
  const a = mean(judged.map((r) => r.rmse[model] ?? NaN));
  const b = mean(judged.map((r) => r.rmse[against] ?? NaN));
  const gain = 1 - a / b;
  const wins = judged.filter((r) => (r.rmse[model] ?? NaN) < (r.rmse[against] ?? NaN)).length;
  return {
    model,
    against,
    averageRmse: a,
    comparisonRmse: b,
    improvement: gain,
    roundsBetter: wins,
    judgedRounds: judged.length,
    passes:
      gain >= RULES.successMargin &&
      wins >= Math.min(RULES.successRounds, judged.length) &&
      judged.length === RULES.roundYears.length,
  };
}

/** Model B against Model A on the rows both share (inner join on round, region, forecast date). */
export function shared(fcB: Forecast[], fcA: Forecast[], suffix = "_A"): Forecast[] {
  const key = (f: Forecast) => `${f.round}|${f.region}|${f.t}`;
  const a = new Map(fcA.map((f) => [key(f), f]));
  const out: Forecast[] = [];
  for (const f of fcB) {
    const g = a.get(key(f));
    if (g) out.push({ ...f, [`ridge${suffix}`]: g.ridge });
  }
  return out;
}

/** RMSE by round and region (judged rounds and final round). */
export function errorsByRegion(fc: Forecast[], models: string[]) {
  const out: { round: number; region: string; n: number; rmse: Record<string, number> }[] = [];
  const groups = new Map<string, Forecast[]>();
  for (const f of fc)
    groups.set(`${f.round}|${f.region}`, [...(groups.get(`${f.round}|${f.region}`) ?? []), f]);
  for (const [k, g] of groups) {
    const [round, region = ""] = k.split("|");
    out.push({
      round: Number(round),
      region,
      n: g.length,
      rmse: Object.fromEntries(
        models.map((m) => [
          m,
          rmse(
            g.map((f) => f.y),
            g.map((f) => val(f, m)),
          ),
        ]),
      ),
    });
  }
  return out.sort((a, b) => a.round - b.round || a.region.localeCompare(b.region));
}
