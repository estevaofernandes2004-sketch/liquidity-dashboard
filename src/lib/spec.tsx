// The specification chosen by the user, shared by every page (the component choice carries through to forecasting).
// The default is the thesis specification. Choices that only change the view (level, units shown, period, quarter)
// are not part of the specification; everything that changes a number is.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const ALL_COMPONENTS = [
  "absorption_time",
  "pct_repriced",
  "revision_rate",
  "discount",
  "turnover",
] as const;
export const MUNI_COMPONENTS = ["absorption_time", "pct_repriced", "revision_rate", "discount"];
export const COMPONENT_LABEL: Record<string, string> = {
  absorption_time: "Absorption time",
  pct_repriced: "% repriced",
  revision_rate: "Revision rate",
  discount: "Discount",
  turnover: "Turnover",
};
export const COMPONENT_SIGN_NOTE: Record<string, string> = {
  absorption_time: "+ : a longer absorption time is less liquid",
  pct_repriced: "+ : more listings repriced is less liquid",
  revision_rate: "− : a larger (more negative) price revision is less liquid",
  discount: "− : a larger (more negative) discount is less liquid",
  turnover: "− : lower turnover (transactions as % of the dwelling stock) is less liquid",
};

export const VARIABLES: { key: string; label: string; official: boolean; available: boolean }[] = [
  {
    key: "rate",
    label: "Mortgage rate — main series (new contracts, renegotiations excluded)",
    official: true,
    available: true,
  },
  {
    key: "rate_new_operations",
    label: "Mortgage rate — series with renegotiations (new operations)",
    official: false,
    available: true,
  },
  { key: "euribor_6m", label: "6-month Euribor", official: false, available: true },
  { key: "unemployment", label: "Unemployment — regional", official: true, available: true },
  {
    key: "unemployment_national",
    label: "Unemployment — national",
    official: false,
    available: true,
  },
  {
    key: "foreign_investment",
    label: "Foreign demand (direct investment in real estate)",
    official: true,
    available: true,
  },
  {
    key: "credit_standards",
    label: "Credit standards for housing loans (Bank Lending Survey)",
    official: true,
    available: true,
  },
];

/** The four Model B variables of the thesis, in the order of the official results. */
export const THESIS_VARIABLES: { key: string; short: string; author: string; sign: "+" | "−" }[] = [
  { key: "rate", short: "mortgage rate", author: "Estêvão Fernandes", sign: "+" },
  { key: "unemployment", short: "unemployment", author: "Estêvão Fernandes", sign: "+" },
  { key: "foreign_investment", short: "foreign demand", author: "António Santos", sign: "−" },
  { key: "credit_standards", short: "credit standards", author: "António Santos", sign: "+" },
];
export const shortVar = (k: string) => THESIS_VARIABLES.find((v) => v.key === k)?.short ?? k;

export interface Spec {
  components: string[];
  weights: "equal" | "pca" | "custom";
  custom: Record<string, number>;
  minComponents: number | null; // null = default k − 1
  threshold: number;
  inputs: string[] | null; // null = all liquidity inputs of the chosen components
  variable: string;
  macroCols: "fwd+chg" | "chg";
  horizon: 2 | 4 | 8;
  alpha: number;
}

export const OFFICIAL: Spec = {
  components: [...ALL_COMPONENTS],
  weights: "equal",
  custom: Object.fromEntries(ALL_COMPONENTS.map((c) => [c, 1])),
  minComponents: null,
  threshold: 0.5,
  inputs: null,
  variable: "unemployment",
  macroCols: "fwd+chg",
  horizon: 4,
  alpha: 1,
};

export function isOfficial(s: Spec): boolean {
  const officialVar = VARIABLES.find((v) => v.key === s.variable)?.official ?? false;
  return (
    s.components.length === ALL_COMPONENTS.length &&
    s.weights === "equal" &&
    s.minComponents === null &&
    s.threshold === 0.5 &&
    s.inputs === null &&
    officialVar &&
    s.macroCols === "fwd+chg" &&
    s.horizon === 4 &&
    s.alpha === 1
  );
}

/** Minimum components in force for k chosen components. */
export const minFor = (s: Spec, k: number) => s.minComponents ?? Math.max(1, k - 1);

const KEY = "lri-dashboard-spec";
interface Ctx {
  spec: Spec;
  set: (patch: Partial<Spec>) => void;
  reset: () => void;
  official: boolean;
}
const SpecContext = createContext<Ctx | null>(null);

export function SpecProvider({ children }: { children: ReactNode }) {
  const [spec, setSpec] = useState<Spec>(OFFICIAL);
  useEffect(() => {
    try {
      const s = sessionStorage.getItem(KEY);
      if (s) setSpec({ ...OFFICIAL, ...JSON.parse(s) });
    } catch {
      /* ignore */
    }
  }, []);
  const save = (s: Spec) => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  };
  const set = useCallback((patch: Partial<Spec>) => {
    setSpec((prev) => {
      const next = { ...prev, ...patch };
      save(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    setSpec(OFFICIAL);
    save(OFFICIAL);
  }, []);
  const value = useMemo(
    () => ({ spec, set, reset, official: isOfficial(spec) }),
    [spec, set, reset],
  );
  return <SpecContext.Provider value={value}>{children}</SpecContext.Provider>;
}

export function useSpec(): Ctx {
  const c = useContext(SpecContext);
  if (!c) throw new Error("useSpec outside SpecProvider");
  return c;
}
