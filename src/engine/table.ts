// Modelling table, as ml_v4.build_table, rebuilt from the score cube for any set of components.
// One row per region and forecast date t (every ruler date, from 2017Q4):
//   lvl_<c>  score of component c at t, on the ruler of t
//   chg_<c>  that score minus the score of t−4, both on the ruler of t (lag 4 whatever the horizon)
//   ref      the index at t on the ruler of t: the simple reference
//   target   the index of t+h on the ruler of t: the realised value (null when t+h is after the data)
// Model B adds fwd_<var> and chg_<var> from macro.json (as the Model B notebooks build them).
import type { Macro, ScoreCube } from "./types";
import { q2i } from "./util";

export interface TableRow {
  region: string;
  t: number; // forecast date (quarter index)
  tp: number; // target quarter
  x: Record<string, number | null>; // inputs
  ref: number | null;
  target: number | null;
}

const LAG = 4;

export function cubeScore(
  cube: ScoreCube,
  ruler: string,
  c: string,
  r: string,
  offset: number,
): number | null {
  const j = cube.offsets.indexOf(offset);
  if (j < 0) throw new Error(`offset ${offset} not in the score cube`);
  const k = cube.k[ruler]?.[c]?.[r]?.[j];
  return k === null || k === undefined ? null : k / (2 * (cube.N[ruler]?.[c] ?? NaN));
}

/** Equal-weight index on the ruler of t (lri_v4._finish): mean of the scores present, if at least minC of them. */
export function cubeIndex(
  cube: ScoreCube,
  ruler: string,
  r: string,
  offset: number,
  comps: string[],
  minC: number,
): number | null {
  let s = 0;
  let n = 0;
  for (const c of comps) {
    const v = cubeScore(cube, ruler, c, r, offset);
    if (v === null) continue;
    s += v;
    n += 1;
  }
  return n >= minC && n > 0 ? s / n : null;
}

export const liquidityInputs = (comps: string[]): string[] => [
  ...comps.map((c) => `lvl_${c}`),
  ...comps.map((c) => `chg_${c}`),
];

export function buildTable(
  cube: ScoreCube,
  comps: string[],
  minC: number,
  horizon: number,
  macro?: { data: Macro; variable: string },
): TableRow[] {
  if (!cube.offsets.includes(horizon))
    throw new Error(`horizon ${horizon} not available in the score cube`);
  let fwd: Record<string, (number | null)[]> | undefined;
  let chg: Record<string, (number | null)[]> | undefined;
  if (macro) {
    const v = macro.data.variables[macro.variable]?.by_horizon[String(horizon)];
    if (!v) throw new Error(`macro variable ${macro.variable} not available at horizon ${horizon}`);
    fwd = v.fwd;
    chg = v.chg;
  }
  const rows: TableRow[] = [];
  cube.rulers.forEach((ruler) => {
    const t = q2i(ruler);
    const di = macro ? macro.data.dates.indexOf(ruler) : -1;
    for (const r of cube.regions) {
      const x: Record<string, number | null> = {};
      for (const c of comps) {
        const now = cubeScore(cube, ruler, c, r, 0);
        const past = cubeScore(cube, ruler, c, r, -LAG);
        x[`lvl_${c}`] = now;
        x[`chg_${c}`] = now === null || past === null ? null : now - past;
      }
      if (macro && fwd && chg) {
        x[`fwd_${macro.variable}`] = di >= 0 ? (fwd[r]?.[di] ?? null) : null;
        x[`chg_${macro.variable}`] = di >= 0 ? (chg[r]?.[di] ?? null) : null;
      }
      rows.push({
        region: r,
        t,
        tp: t + horizon,
        x,
        ref: cubeIndex(cube, ruler, r, 0, comps, minC),
        target: cubeIndex(cube, ruler, r, horizon, comps, minC),
      });
    }
  });
  return rows;
}
