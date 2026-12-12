// Types of the files in public/data/, written by liquidity_risk_index/export_dashboard_data.ipynb.
// Scores are stored exactly: score = k / (2 * N), with k an integer (null = no score).

export type Records = { columns: string[]; rows: (string | number | boolean | null)[][] };

export type UnitScores = Record<string, (number | null)[]>; // component -> k aligned with periods

export interface MuniBlock {
  units: { sir_region: string; municipality: string; region: string; dense: boolean }[];
  k: UnitScores[];
  N: Record<string, number>;
}

export interface ScoresFullWindow {
  periods: string[];
  components: { regional: string[]; municipal: string[] };
  signs: Record<string, number>;
  rules: {
    min_regional: number;
    min_municipal: number;
    flag_threshold: number;
    sir_border_change: string;
  };
  regional: {
    units: string[];
    k: Record<string, UnitScores>;
    sir_old_borders: Record<string, number[]>;
    transactions_4q: Record<string, (number | null)[]>;
    N: Record<string, number>;
  };
  municipal_national: MuniBlock;
  municipal_dense: MuniBlock;
  pca_weights: Record<string, number>;
}

export interface ScoreCube {
  rulers: string[];
  offsets: number[];
  regions: string[];
  components: string[];
  N: Record<string, Record<string, number>>;
  k: Record<string, Record<string, Record<string, (number | null)[]>>>; // ruler -> component -> region -> by offset
}

export interface IndexOfficial {
  periods: string[];
  full_window: {
    regional: Record<string, (number | null)[]>;
    municipal_national: Record<string, (number | null)[]>; // key "sir_region|municipality"
    municipal_dense: Record<string, (number | null)[]>;
    mainland: (number | null)[];
  };
  real_time_regional_for_reference_only: Record<string, (number | null)[]>;
}

export interface MacroVariable {
  label: string;
  notebook?: string;
  same_value_all_regions?: boolean;
  expected_sign_fwd?: number;
  status: string;
  by_horizon: Record<
    string,
    { fwd: Record<string, (number | null)[]>; chg: Record<string, (number | null)[]> }
  >;
}

export interface Macro {
  dates: string[];
  regions: string[];
  horizons: number[];
  variables: Record<string, MacroVariable>;
}

export interface VerdictSummary {
  "average RMSE": number;
  "comparison RMSE": number;
  improvement: number;
  "rounds better": string;
  passes: boolean;
}

export interface GbRun {
  components: string[];
  min_components: number;
  model: "A" | "B";
  variable: string | null;
  macro: string | null;
  horizon: number;
  forecasts: Records;
  errors: Records;
  verdict_vs_ref: VerdictSummary;
  verdict_vs_model_a?: VerdictSummary;
  scenarios?: {
    date: string;
    sd: number;
    train_min: number;
    train_max: number;
    rows: Records;
  } | null;
}

export interface GbMenu {
  component_sets: Record<string, string[]>;
  horizons: number[];
  variables: string[];
  macro: string[];
  runs: Record<string, GbRun>;
}

export interface MlOfficial {
  settings: {
    horizon: number;
    round_years: number[];
    final_year: number;
    min_train: number;
    clip: [number, number];
    ridge_alpha: number;
    gb: Record<string, number>;
    success_margin: number;
    success_rounds: number;
    inputs_a: string[];
    inputs_a_muni: string[];
  };
  labels: Record<string, string>;
  model_a_verdict_recomputed: Records;
  [group: string]: unknown;
}

export interface Manifest {
  generated: string;
  thesis_commit: string | null;
  thesis_commit_note: string;
  versions: Record<string, string>;
  sources_read: Record<string, string>;
  files: Record<string, { bytes: number }>;
  checks: Record<string, unknown>;
}

export interface DataBundle {
  scores: ScoresFullWindow;
  cube: ScoreCube;
  official: IndexOfficial;
  macro: Macro;
  ml: MlOfficial;
  gb: GbMenu;
  manifest: Manifest;
}

export const DATA_FILES = {
  scores: "scores_full_window.json",
  cube: "score_cube.json",
  official: "index_official.json",
  macro: "macro.json",
  ml: "ml_official.json",
  gb: "gb_menu.json",
  manifest: "manifest.json",
} as const;
