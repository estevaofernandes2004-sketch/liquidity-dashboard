// Colour-blind-safe categorical palette (validated: adjacent CVD ΔE ≥ 11.8, normal-vision ΔE ≥ 20.5 on white).
// One fixed colour per region on every page; models and municipalities use other slots, never a region's.
export const REGION_COLOR: Record<string, string> = {
  Norte: "#257de0",
  Centro: "#f47230",
  "AM Lisboa": "#00b894",
  Alentejo: "#f2a600",
  Algarve: "#ee7fac",
};
export const MAINLAND_COLOR = "#191919";
export const regionColor = (r: string): string => REGION_COLOR[r] ?? "#666666";

export const MODEL_COLOR = {
  realised: "#191919",
  ref: "#8a8a8a",
  modelA: "#6a4ce2",
  modelB: "#008a17",
};

/** Up to three highlighted municipalities (slots not used by regions). */
export const EXTRA_SLOTS = ["#008a17", "#6a4ce2", "#ec4647"];

export const TEXT = { primary: "#191919", secondary: "#666666", grid: "#e5e5e5" };

/** Sequential blue ramp (0 = most liquid → light, 1 = least liquid → dark). */
const SEQ = [
  "#cce3fd",
  "#b6d5f8",
  "#9dc8f7",
  "#84b9f3",
  "#6aabf1",
  "#519ced",
  "#338ced",
  "#257de0",
  "#2370cd",
  "#1b64be",
  "#1757ac",
  "#0f4a96",
  "#0e3d7e",
];
export const seqColor = (v: number | null): string =>
  v === null ? "#f3f3f3" : SEQ[Math.min(SEQ.length - 1, Math.max(0, Math.floor(v * SEQ.length)))]!;

/** Shaded episodes on every time chart. */
export const EPISODES = [
  { from: "2020Q2", to: "2020Q4", label: "Covid 2020" },
  { from: "2022Q1", to: "2023Q4", label: "2022–23 rate rise" },
];
