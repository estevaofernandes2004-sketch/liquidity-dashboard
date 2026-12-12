// Full-window index, as lri_v4.build_v4_all / _finish / national / flag / breadth.
// Index = weighted mean of the chosen component scores when at least `minComponents` of them exist.
// Blanks are never filled. Equal weights reproduce the official index.
import type { MuniBlock, ScoresFullWindow, UnitScores } from "./types";

export type Series = (number | null)[];

export interface IndexSpec {
  components: string[];
  weights: Record<string, number>; // relative weights of the chosen components (renormalised over those present)
  minComponents: number;
}

export const score = (k: number | null | undefined, N: number): number | null =>
  k === null || k === undefined ? null : k / (2 * N);

/** Default minimum for k chosen components: k − 1, at least 1 (MIN_REG = 4 of 5, MIN_MUNI = 3 of 4, leave-one-out = 3 of 4). */
export const defaultMin = (k: number): number => Math.max(1, k - 1);

export function unitIndex(
  unit: UnitScores,
  N: Record<string, number>,
  spec: IndexSpec,
  nPeriods: number,
): Series {
  const out: Series = new Array(nPeriods).fill(null);
  for (let i = 0; i < nPeriods; i++) {
    let num = 0;
    let den = 0;
    let n = 0;
    for (const c of spec.components) {
      const s = score(unit[c]?.[i], N[c] ?? NaN);
      if (s === null) continue;
      const w = spec.weights[c] ?? 1;
      num += w * s;
      den += w;
      n += 1;
    }
    if (n >= spec.minComponents && n > 0 && den > 0) out[i] = num / den;
  }
  return out;
}

export function regionalIndex(sc: ScoresFullWindow, spec: IndexSpec): Record<string, Series> {
  const n = sc.periods.length;
  return Object.fromEntries(
    sc.regional.units.map((r) => [r, unitIndex(sc.regional.k[r] ?? {}, sc.regional.N, spec, n)]),
  );
}

export function municipalIndex(block: MuniBlock, spec: IndexSpec, nPeriods: number): Series[] {
  return block.k.map((u) => unitIndex(u, block.N, spec, nPeriods));
}

/** Component score series of one unit (for the Components page). */
export function componentSeries(
  unit: UnitScores,
  N: Record<string, number>,
  c: string,
  nPeriods: number,
): Series {
  return Array.from({ length: nPeriods }, (_, i) => score(unit[c]?.[i], N[c] ?? NaN));
}

/** Mainland: transaction-weighted mean of the regional index, weights renormalised over the regions present. */
export function mainland(
  reg: Record<string, Series>,
  weights: Record<string, (number | null)[]>,
  regions: string[],
): Series {
  const n = reg[regions[0]!]?.length ?? 0;
  const out: Series = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    let num = 0;
    let den = 0;
    let cnt = 0;
    for (const r of regions) {
      const x = reg[r]?.[i] ?? null;
      const w = weights[r]?.[i] ?? null;
      if (x === null || w === null) continue;
      num += x * w;
      den += w;
      cnt += 1;
    }
    if (cnt > 0) out[i] = num / den;
  }
  return out;
}

export const flag = (x: number | null, threshold: number): number | null =>
  x === null ? null : x > threshold ? 1 : 0;

/** Share of the scored municipalities of each region above the threshold, per quarter. */
export function breadth(
  idx: Series[],
  units: MuniBlock["units"],
  threshold: number,
  nPeriods: number,
): Record<string, { share: (number | null)[]; nScored: number[] }> {
  const out: Record<string, { share: (number | null)[]; nScored: number[] }> = {};
  units.forEach((u, j) => {
    const o = (out[u.region] ??= {
      share: new Array(nPeriods).fill(0),
      nScored: new Array(nPeriods).fill(0),
    });
    for (let i = 0; i < nPeriods; i++) {
      const x = idx[j]?.[i] ?? null;
      if (x === null) continue;
      o.nScored[i] = o.nScored[i]! + 1;
      if (x > threshold) o.share[i] = (o.share[i] ?? 0) + 1;
    }
  });
  for (const o of Object.values(out))
    o.share = o.share.map((s, i) => (o.nScored[i] ? (s ?? 0) / o.nScored[i]! : null));
  return out;
}
