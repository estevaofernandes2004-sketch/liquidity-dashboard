// What the pages compute from the data and the specification.
import {
  mainland,
  municipalIndex,
  regionalIndex,
  type IndexSpec,
  type Series,
} from "@/engine/indexCalc";
import {
  errors,
  runRounds,
  shared,
  verdict,
  type Errors,
  type Forecast,
  type Verdict,
} from "@/engine/rounds";
import { scenarios, trainingRange } from "@/engine/scenarios";
import { buildTable, liquidityInputs, type TableRow } from "@/engine/table";
import type { DataBundle, GbRun } from "@/engine/types";

import { MUNI_COMPONENTS, minFor, type Spec } from "./spec";

export type Level = "mainland" | "regional" | "dense" | "all";
export const LEVEL_LABEL: Record<Level, string> = {
  mainland: "Mainland index",
  regional: "Regions",
  dense: "Municipalities — dense set (43, own ruler)",
  all: "All mainland municipalities (national ruler)",
};

export const isMuni = (l: Level) => l === "dense" || l === "all";

export function levelComponents(spec: Spec, level: Level): string[] {
  return isMuni(level)
    ? spec.components.filter((c) => MUNI_COMPONENTS.includes(c))
    : spec.components;
}

export function indexSpecFor(data: DataBundle, spec: Spec, level: Level): IndexSpec {
  const comps = levelComponents(spec, level);
  const weights: Record<string, number> = {};
  for (const c of comps) {
    if (spec.weights === "pca" && !isMuni(level)) weights[c] = data.scores.pca_weights[c] ?? 1;
    else if (spec.weights === "custom") weights[c] = spec.custom[c] ?? 1;
    else weights[c] = 1;
  }
  return { components: comps, weights, minComponents: minFor(spec, comps.length) };
}

export interface UnitRow {
  key: string;
  label: string;
  region: string;
  sirRegion?: string;
  dense?: boolean;
}

/** Index of every unit of a level for the specification, and the official index of the same units. */
export function levelIndex(
  data: DataBundle,
  spec: Spec,
  level: Level,
): { units: UnitRow[]; series: Series[]; official: Series[] } {
  const sc = data.scores;
  const nP = sc.periods.length;
  const ispec = indexSpecFor(data, spec, level);
  if (level === "regional" || level === "mainland") {
    const reg = ispec.components.length
      ? regionalIndex(sc, ispec)
      : Object.fromEntries(sc.regional.units.map((r) => [r, new Array(nP).fill(null)]));
    if (level === "mainland")
      return {
        units: [{ key: "Mainland", label: "Mainland", region: "Mainland" }],
        series: [mainland(reg, sc.regional.transactions_4q, sc.regional.units)],
        official: [data.official.full_window.mainland],
      };
    return {
      units: sc.regional.units.map((r) => ({ key: r, label: r, region: r })),
      series: sc.regional.units.map((r) => reg[r] ?? []),
      official: sc.regional.units.map((r) => data.official.full_window.regional[r] ?? []),
    };
  }
  const block = level === "dense" ? sc.municipal_dense : sc.municipal_national;
  const off =
    level === "dense"
      ? data.official.full_window.municipal_dense
      : data.official.full_window.municipal_national;
  const series = ispec.components.length
    ? municipalIndex(block, ispec, nP)
    : block.units.map(() => new Array(nP).fill(null));
  return {
    units: block.units.map((u) => ({
      key: `${u.sir_region}|${u.municipality}`,
      label: u.municipality,
      region: u.region,
      sirRegion: u.sir_region,
      dense: u.dense,
    })),
    series,
    official: block.units.map(
      (u) => off[`${u.sir_region}|${u.municipality}`] ?? new Array(nP).fill(null),
    ),
  };
}

// ------------------------------------------------------------------------------------------------- forecasting

export interface ForecastRun {
  comps: string[];
  minC: number;
  horizon: number;
  alpha: number;
  inputsA: string[];
  inputsB: string[] | null;
  variable: string | null;
  T: TableRow[];
  TB: TableRow[] | null;
  fcA: Forecast[];
  fcB: Forecast[] | null; // on the rows shared with Model A, with ridge_A
  errA: Errors;
  errB: Errors | null;
  vA: Verdict;
  vBA: Verdict | null;
  vBR: Verdict | null;
  range: ReturnType<typeof trainingRange> | null;
  scen: ReturnType<typeof scenarios>;
  gbKeyA: string | null;
  gbKeyB: string | null;
  error?: string;
}

export function componentSetName(comps: string[], all: string[]): string | null {
  if (comps.length === all.length) return "official";
  if (comps.length === all.length - 1) return `without_${all.find((c) => !comps.includes(c))}`;
  return null;
}

export function runForecast(
  data: DataBundle,
  spec: Spec,
  variable: string | null,
): ForecastRun | { error: string } {
  const comps = spec.components;
  if (!comps.length) return { error: "Choose at least one component." };
  const minC = minFor(spec, comps.length);
  const h = spec.horizon;
  const allInputs = liquidityInputs(comps);
  const inputsA = spec.inputs ? spec.inputs.filter((c) => allInputs.includes(c)) : allInputs;
  if (!inputsA.length) return { error: "Choose at least one liquidity input." };
  const T = buildTable(data.cube, comps, minC, h);
  const fcA = runRounds(T, inputsA, h, spec.alpha);
  if (!fcA.length) return { error: "No round has the 40 training rows it needs with this choice." };
  const errA = errors(fcA, ["ref", "ridge"]);
  const vA = verdict(errA, "ridge", "ref");
  const set =
    spec.inputs === null && spec.minComponents === null
      ? componentSetName(comps, data.cube.components)
      : null;
  const gbKeyA = set ? `${set}|A|-|${h}` : null;
  let TB = null,
    fcB = null,
    errB = null,
    vBA = null,
    vBR = null,
    range = null,
    scen = null,
    inputsB = null,
    gbKeyB = null;
  if (variable) {
    TB = buildTable(data.cube, comps, minC, h, { data: data.macro, variable });
    const extra =
      spec.macroCols === "fwd+chg" ? [`fwd_${variable}`, `chg_${variable}`] : [`chg_${variable}`];
    inputsB = [...inputsA, ...extra];
    fcB = shared(runRounds(TB, inputsB, h, spec.alpha), fcA);
    if (fcB.length) {
      errB = errors(fcB, ["ref", "ridge_A", "ridge"]);
      vBA = verdict(errB, "ridge", "ridge_A");
      vBR = verdict(errB, "ridge", "ref");
      range = trainingRange(TB, inputsB, extra, h);
    }
    scen = spec.macroCols === "fwd+chg" ? scenarios(TB, inputsB, variable, h, spec.alpha) : null;
    gbKeyB = set ? `${set}|B|${variable}|${spec.macroCols}|${h}` : null;
  }
  return {
    comps,
    minC,
    horizon: h,
    alpha: spec.alpha,
    inputsA,
    inputsB,
    variable,
    T,
    TB,
    fcA,
    fcB,
    errA,
    errB,
    vA,
    vBA,
    vBR,
    range,
    scen,
    gbKeyA,
    gbKeyB,
  };
}

export const gbRun = (data: DataBundle, key: string | null): GbRun | null =>
  key ? (data.gb.runs[key] ?? null) : null;

export const pct = (x: number) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;
