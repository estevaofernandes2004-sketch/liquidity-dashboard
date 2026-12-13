// Comparisons of the engine with the official outputs. Used by the Vitest suites and by the hidden /validation page.
import { mainland, municipalIndex, regionalIndex, type IndexSpec, type Series } from "./indexCalc";
import { errors, runRounds, shared, val, type Forecast } from "./rounds";
import { scenarios } from "./scenarios";
import { buildTable, liquidityInputs } from "./table";
import type { DataBundle, MuniBlock, Records } from "./types";
import { i2q, toObjects } from "./util";

export interface Check {
  id: string;
  label: string;
  compared: number;
  maxAbsDiff: number;
  tolerance: number;
  pass: boolean;
  note?: string | undefined;
}

/** The four Model B variables of the thesis (model_b_<key>.ipynb). */
export const THESIS_VARS = ["rate", "unemployment", "foreign_investment", "credit_standards"];
const VAR_NAME: Record<string, string> = {
  rate: "mortgage rate",
  unemployment: "unemployment",
  foreign_investment: "foreign demand",
  credit_standards: "credit standards",
};
const vn = (v: string) => VAR_NAME[v] ?? v;

const TOL_INDEX = 1e-9;
const TOL_MODEL = 1e-6;

function compareSeries(
  a: Series,
  b: (number | null)[],
): { n: number; d: number; patternOk: boolean } {
  let n = 0;
  let d = 0;
  let patternOk = a.length === b.length;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] ?? null;
    const y = b[i] ?? null;
    if ((x === null) !== (y === null)) patternOk = false;
    if (x !== null && y !== null) {
      n += 1;
      d = Math.max(d, Math.abs(x - y));
    }
  }
  return { n, d, patternOk };
}

function check(
  id: string,
  label: string,
  n: number,
  d: number,
  tol: number,
  extraOk = true,
  note?: string,
): Check {
  return {
    id,
    label,
    compared: n,
    maxAbsDiff: d,
    tolerance: tol,
    pass: extraOk && n > 0 && d <= tol,
    note,
  };
}

export const officialIndexSpec = (components: string[]): IndexSpec => ({
  components,
  weights: Object.fromEntries(components.map((c) => [c, 1])),
  minComponents: components.length - 1,
});

const rec = (data: DataBundle, group: string, name: string): Records =>
  (data.ml[group] as Record<string, Records>)[name] ?? { columns: [], rows: [] };

/** 1 · Full-window index (regional, municipal national ruler, dense set, mainland) against the official values. */
export function checkFullWindow(data: DataBundle): Check[] {
  const { scores: sc, official: off } = data;
  const nP = sc.periods.length;
  const reg = regionalIndex(sc, officialIndexSpec(sc.components.regional));
  let n = 0;
  let d = 0;
  let ok = true;
  for (const r of sc.regional.units) {
    const c = compareSeries(reg[r] ?? [], off.full_window.regional[r] ?? []);
    n += c.n;
    d = Math.max(d, c.d);
    ok &&= c.patternOk;
  }
  const out = [check("index-regional", "Full-window index, regional", n, d, TOL_INDEX, ok)];
  const muni = (
    block: MuniBlock,
    offMap: Record<string, (number | null)[]>,
    id: string,
    label: string,
  ) => {
    const idx = municipalIndex(block, officialIndexSpec(sc.components.municipal), nP);
    let n2 = 0;
    let d2 = 0;
    let ok2 = true;
    const seen = new Set<string>();
    block.units.forEach((u, j) => {
      const key = `${u.sir_region}|${u.municipality}`;
      seen.add(key);
      const c = compareSeries(idx[j] ?? [], offMap[key] ?? new Array(nP).fill(null));
      n2 += c.n;
      d2 = Math.max(d2, c.d);
      ok2 &&= c.patternOk;
    });
    for (const [key, s] of Object.entries(offMap))
      if (!seen.has(key) && s.some((v) => v !== null)) ok2 = false;
    out.push(check(id, label, n2, d2, TOL_INDEX, ok2));
  };
  muni(
    sc.municipal_national,
    off.full_window.municipal_national,
    "index-municipal",
    "Full-window index, all municipalities (national ruler)",
  );
  muni(
    sc.municipal_dense,
    off.full_window.municipal_dense,
    "index-dense",
    "Full-window index, dense set (own ruler)",
  );
  const ml = mainland(reg, sc.regional.transactions_4q, sc.regional.units);
  const c = compareSeries(ml, off.full_window.mainland);
  out.push(check("index-mainland", "Mainland index", c.n, c.d, TOL_INDEX, c.patternOk));
  return out;
}

/** 2 · Simple reference and realised value rebuilt from the score cube against model_a_table.csv. */
export function checkCube(data: DataBundle): Check[] {
  const comps = data.cube.components;
  const T = buildTable(data.cube, comps, comps.length - 1, 4);
  const byKey = new Map(T.map((r) => [`${r.region}|${i2q(r.t)}`, r]));
  const tab = toObjects<{
    region: string;
    period: string;
    ref: number | null;
    target: number | null;
  }>(rec(data, "model_a", "model_a_table"));
  const out: Check[] = [];
  for (const col of ["ref", "target"] as const) {
    let n = 0;
    let d = 0;
    let ok = tab.length === T.length;
    for (const row of tab) {
      const mine = byKey.get(`${row.region}|${row.period}`)?.[col] ?? null;
      const theirs = row[col];
      if ((mine === null) !== (theirs === null)) ok = false;
      if (mine !== null && theirs !== null) {
        n += 1;
        d = Math.max(d, Math.abs(mine - theirs));
      }
    }
    out.push(
      check(
        `cube-${col}`,
        col === "ref"
          ? "Simple reference from the score cube"
          : "Realised value from the score cube",
        n,
        d,
        TOL_INDEX,
        ok,
      ),
    );
  }
  return out;
}

function compareForecasts(
  mine: Forecast[],
  saved: Record<string, unknown>[],
  mineCol: string,
  savedCol: string,
) {
  const m = new Map(mine.map((f) => [`${f.round}|${f.region}|${i2q(f.t)}`, f]));
  let n = 0;
  let d = 0;
  let ok = mine.length === saved.length;
  for (const s of saved) {
    const f = m.get(`${s["round"]}|${s["region"]}|${s["period"]}`);
    if (!f) {
      ok = false;
      continue;
    }
    n += 1;
    d = Math.max(d, Math.abs(val(f, mineCol) - (s[savedCol] as number)));
  }
  return { n, d, ok };
}

/** Official ridge Model A (regional). */
export function modelA(data: DataBundle) {
  const comps = data.cube.components;
  const T = buildTable(data.cube, comps, comps.length - 1, 4);
  return runRounds(T, liquidityInputs(comps), 4);
}

/** Official ridge Model B for one variable (regional), with Model A on the shared rows. */
export function modelB(data: DataBundle, variable: string) {
  const comps = data.cube.components;
  const T = buildTable(data.cube, comps, comps.length - 1, 4, { data: data.macro, variable });
  const inputs = [...liquidityInputs(comps), `fwd_${variable}`, `chg_${variable}`];
  return { T, inputs, fc: shared(runRounds(T, inputs, 4), modelA(data)) };
}

/** 3 · Ridge Model A against the official forecasts; RMSE per round against model_a_errors.csv. */
export function checkModelA(data: DataBundle): Check[] {
  const fc = modelA(data);
  const saved = toObjects(rec(data, "model_a", "model_a_forecasts"));
  const c = compareForecasts(fc, saved, "ridge", "ridge");
  const e = errors(fc, ["ref", "ridge"]);
  const se = toObjects<{ round: string; ref: number; ridge: number }>(
    rec(data, "model_a", "model_a_errors"),
  );
  let d = 0;
  let n = 0;
  for (const r of e.rounds) {
    const s = se.find((x) => String(x.round) === String(r.round));
    if (!s) continue;
    n += 2;
    d = Math.max(d, Math.abs(r.rmse["ref"]! - s.ref), Math.abs(r.rmse["ridge"]! - s.ridge));
  }
  const avg = se.find((x) => String(x.round).startsWith("average"));
  if (avg) {
    n += 2;
    d = Math.max(
      d,
      Math.abs(e.average["ref"]! - avg.ref),
      Math.abs(e.average["ridge"]! - avg.ridge),
    );
  }
  return [
    check("model-a-forecasts", "Ridge Model A forecasts", c.n, c.d, TOL_MODEL, c.ok),
    check(
      "model-a-rmse",
      "Ridge Model A RMSE per round and average",
      n,
      d,
      TOL_MODEL,
      n === 2 * (e.rounds.length + 1),
    ),
  ];
}

/** 4 · Ridge Model B (the four thesis variables) against the official forecasts. */
export function checkModelB(data: DataBundle): Check[] {
  return THESIS_VARS.flatMap((v) => {
    const { fc } = modelB(data, v);
    const saved = toObjects(rec(data, `model_b_${v}`, `model_b_${v}_forecasts`));
    const c = compareForecasts(fc, saved, "ridge", "ridge");
    const a = compareForecasts(fc, saved, "ridge_A", "ridge_A");
    return [
      check(`model-b-${v}`, `Ridge Model B (${vn(v)}) forecasts`, c.n, c.d, TOL_MODEL, c.ok),
      check(
        `model-b-${v}-A`,
        `Ridge Model A on the rows shared with Model B (${vn(v)})`,
        a.n,
        a.d,
        TOL_MODEL,
        a.ok,
      ),
    ];
  });
}

/** 5 · Ridge scenario deltas against the official scenarios. */
export function checkScenarios(data: DataBundle): Check[] {
  return THESIS_VARS.map((v) => {
    const { T, inputs } = modelB(data, v);
    const s = scenarios(T, inputs, v, 4);
    const saved = toObjects<Record<string, number | string | boolean>>(
      rec(data, `model_b_${v}`, `model_b_${v}_scenarios`),
    );
    let n = 0;
    let d = 0;
    let ok = !!s && s.rows.length === saved.length;
    for (const row of saved) {
      const m = s?.rows.find((r) => r.shock === row["shock (SD)"] && r.region === row["region"]);
      if (!m) {
        ok = false;
        continue;
      }
      n += 1;
      d = Math.max(
        d,
        Math.abs(m.change - (row["ridge change"] as number)),
        Math.abs(m.ridge - (row["ridge"] as number)),
      );
      if (m.outside !== row["outside training range"]) ok = false;
    }
    return check(
      `scenarios-${v}`,
      `Ridge scenarios (${vn(v)}): forecast and change`,
      n,
      d,
      TOL_MODEL,
      ok,
    );
  });
}

/** Official ridge scenario of one thesis variable, computed by the engine (its date is the scenario date). */
export function officialScenario(data: DataBundle, variable: string) {
  const { T, inputs } = modelB(data, variable);
  return scenarios(T, inputs, variable, 4);
}

/** 6 · The official entries of the gradient-boosting menu equal the saved gradient-boosting forecasts. */
export function checkGbMenu(data: DataBundle): Check[] {
  const entries: [string, string, string, string][] = [
    ["official|A|-|4", "model_a", "model_a_forecasts", "Model A"],
    ...THESIS_VARS.map((v): [string, string, string, string] => [
      `official|B|${v}|fwd+chg|4`,
      `model_b_${v}`,
      `model_b_${v}_forecasts`,
      `Model B (${vn(v)})`,
    ]),
  ];
  return entries.map(([key, group, name, label]) => {
    const run = data.gb.runs[key];
    const saved = toObjects<Record<string, number | string>>(rec(data, group, name));
    const mine = run ? toObjects<Record<string, number | string>>(run.forecasts) : [];
    const k = (r: Record<string, number | string>) => `${r["round"]}|${r["region"]}|${r["period"]}`;
    const byKey = new Map(saved.map((r) => [k(r), r]));
    let n = 0;
    let d = 0;
    let ok = !!run && mine.length === saved.length;
    for (const r of mine) {
      const s = byKey.get(k(r));
      if (!s) {
        ok = false;
        continue;
      }
      n += 1;
      d = Math.max(d, Math.abs((r["gb"] as number) - (s["gb"] as number)));
    }
    return check(
      `gb-menu-${key}`,
      `Gradient-boosting menu, official run: ${label}`,
      n,
      d,
      TOL_MODEL,
      ok,
    );
  });
}

export function runAllChecks(data: DataBundle): Check[] {
  return [
    ...checkFullWindow(data),
    ...checkCube(data),
    ...checkModelA(data),
    ...checkModelB(data),
    ...checkScenarios(data),
    ...checkGbMenu(data),
  ];
}
