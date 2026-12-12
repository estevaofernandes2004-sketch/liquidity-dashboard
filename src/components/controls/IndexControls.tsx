import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import type { DataBundle } from "@/engine/types";
import { isMuni, levelComponents, type Level } from "@/lib/derive";
import { ALL_COMPONENTS, COMPONENT_LABEL, MUNI_COMPONENTS, minFor, useSpec } from "@/lib/spec";

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-sm font-medium text-foreground">{label}</div>
      {children}
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** Components, weights, minimum number of components: the specification of the index. */
export function ComponentControls({
  data,
  level,
  showWeights = true,
}: {
  data: DataBundle;
  level: Level;
  showWeights?: boolean;
}) {
  const { spec, set } = useSpec();
  const muni = isMuni(level);
  const comps = levelComponents(spec, level);
  const k = comps.length;
  const min = minFor(spec, k);
  return (
    <div className="space-y-4">
      <Field
        label="Components"
        hint={
          muni
            ? "Municipal level: turnover is not available (INE does not publish transactions by municipality)."
            : undefined
        }
      >
        <div className="space-y-1">
          {ALL_COMPONENTS.map((c) => {
            const disabled = muni && !MUNI_COMPONENTS.includes(c);
            return (
              <label
                key={c}
                className={`flex items-center gap-2 text-sm ${disabled ? "text-muted-foreground" : ""}`}
              >
                <Checkbox
                  checked={spec.components.includes(c)}
                  disabled={disabled}
                  onCheckedChange={(v) =>
                    set({
                      components: v
                        ? ALL_COMPONENTS.filter((x) => x === c || spec.components.includes(x))
                        : spec.components.filter((x) => x !== c),
                      minComponents: null,
                    })
                  }
                />
                {COMPONENT_LABEL[c]}
              </label>
            );
          })}
        </div>
      </Field>
      {showWeights && (
        <Field
          label="Weights"
          hint={
            spec.weights === "pca" && muni
              ? "PCA weights exist only for the five regional components; equal weights are used at the municipal level."
              : "Equal weights are the thesis rule; PCA weights are the first principal component of section 2 of build_index_v4.ipynb."
          }
        >
          <RadioGroup
            value={spec.weights}
            onValueChange={(v) => set({ weights: v as "equal" | "pca" | "custom" })}
            className="gap-1"
          >
            {(
              [
                ["equal", "Equal (thesis)"],
                ["pca", muni ? "PCA weights (regional only)" : "PCA weights"],
                ["custom", "Custom"],
              ] as const
            ).map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <RadioGroupItem value={v} disabled={v === "pca" && muni} /> {l}
              </label>
            ))}
          </RadioGroup>
          {spec.weights === "pca" && !muni && (
            <ul className="text-xs text-muted-foreground">
              {comps.map((c) => (
                <li key={c}>
                  {COMPONENT_LABEL[c]}: {(data.scores.pca_weights[c] ?? NaN).toFixed(3)}
                </li>
              ))}
            </ul>
          )}
          {spec.weights === "custom" && (
            <div className="space-y-2 pt-1">
              {comps.map((c) => (
                <div key={c}>
                  <div className="flex justify-between text-xs">
                    <span>{COMPONENT_LABEL[c]}</span>
                    <span className="tabular-nums">{(spec.custom[c] ?? 1).toFixed(2)}</span>
                  </div>
                  <Slider
                    min={0}
                    max={1}
                    step={0.05}
                    value={[spec.custom[c] ?? 1]}
                    onValueChange={([v = 1]) => set({ custom: { ...spec.custom, [c]: v } })}
                    aria-label={`weight of ${COMPONENT_LABEL[c]}`}
                  />
                </div>
              ))}
              <div className="text-xs text-muted-foreground">
                Weights are relative; they are rescaled over the components present in each quarter.
              </div>
            </div>
          )}
        </Field>
      )}
      <Field
        label="Minimum number of components"
        hint={`Default: k − 1 = ${Math.max(1, k - 1)} of ${k} (the v4 rule: 4 of 5 regionally, 3 of 4 municipally).`}
      >
        <div className="flex items-center gap-2">
          <select
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
            value={spec.minComponents ?? "default"}
            onChange={(e) =>
              set({ minComponents: e.target.value === "default" ? null : Number(e.target.value) })
            }
          >
            <option value="default">default ({Math.max(1, k - 1)})</option>
            {Array.from({ length: Math.max(k, 1) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <span className="text-sm text-muted-foreground">in force: {min}</span>
        </div>
      </Field>
    </div>
  );
}

export function ThresholdControl() {
  const { spec, set } = useSpec();
  return (
    <Field
      label={`Flag threshold: ${spec.threshold.toFixed(2)}`}
      hint="Default 0.5, the middle of the ruler."
    >
      <Slider
        min={0.3}
        max={0.7}
        step={0.05}
        value={[spec.threshold]}
        onValueChange={([v = 0.5]) => set({ threshold: Math.round(v * 100) / 100 })}
        aria-label="flag threshold"
      />
    </Field>
  );
}

export function LevelControl({
  level,
  onChange,
  options,
}: {
  level: Level;
  onChange: (l: Level) => void;
  options: [Level, string][];
}) {
  return (
    <Field label="Level">
      <RadioGroup value={level} onValueChange={(v) => onChange(v as Level)} className="gap-1">
        {options.map(([v, l]) => (
          <Label key={v} className="flex items-center gap-2 text-sm font-normal">
            <RadioGroupItem value={v} /> {l}
          </Label>
        ))}
      </RadioGroup>
    </Field>
  );
}

export function PeriodControl({
  periods,
  from,
  to,
  onChange,
}: {
  periods: string[];
  from: string;
  to: string;
  onChange: (f: string, t: string) => void;
}) {
  const sel = "rounded-md border border-input bg-background px-2 py-1 text-sm";
  return (
    <Field label="Period">
      <div className="flex items-center gap-2 text-sm">
        <select
          className={sel}
          value={from}
          onChange={(e) => onChange(e.target.value, to < e.target.value ? e.target.value : to)}
        >
          {periods.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        to
        <select
          className={sel}
          value={to}
          onChange={(e) => onChange(from > e.target.value ? e.target.value : from, e.target.value)}
        >
          {periods.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
    </Field>
  );
}
