import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { liquidityInputs } from "@/engine/table";
import { COMPONENT_LABEL, useSpec, VARIABLES } from "@/lib/spec";

import { Field } from "./IndexControls";

export const inputLabel = (c: string) =>
  c.startsWith("lvl_")
    ? `${COMPONENT_LABEL[c.slice(4)]} — level at t`
    : c.startsWith("chg_")
      ? `${COMPONENT_LABEL[c.slice(4)] ?? c.slice(4)} — change since t−4`
      : c;

export function ForecastControls({ scenarios = false }: { scenarios?: boolean }) {
  const { spec, set } = useSpec();
  const all = liquidityInputs(spec.components);
  const chosen = spec.inputs ?? all;
  const sel = "w-full rounded-md border border-input bg-background px-2 py-1 text-sm";
  return (
    <div className="space-y-4">
      {!scenarios && (
        <Field
          label="Liquidity inputs"
          hint="Model A uses all of them (level and change since t−4 of each chosen component)."
        >
          <div className="space-y-1">
            {all.map((c) => (
              <label key={c} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={chosen.includes(c)}
                  onCheckedChange={(v) => {
                    const next = v
                      ? all.filter((x) => x === c || chosen.includes(x))
                      : chosen.filter((x) => x !== c);
                    set({ inputs: next.length === all.length ? null : next });
                  }}
                />
                {inputLabel(c)}
              </label>
            ))}
          </div>
        </Field>
      )}
      <Field label="Model B variable" hint="One macro variable is added to the liquidity inputs.">
        <select
          className={sel}
          value={spec.variable}
          onChange={(e) => set({ variable: e.target.value })}
        >
          {VARIABLES.map((v) => (
            <option key={v.key} value={v.key} disabled={!v.available}>
              {v.label}
              {v.official ? " — thesis" : ""}
            </option>
          ))}
        </select>
      </Field>
      {!scenarios && (
        <Field
          label="Macro columns"
          hint="fwd: change during the forecast period (t → t+h), a conditional forecast. chg: change over the h quarters before t, known at t."
        >
          <RadioGroup
            value={spec.macroCols}
            onValueChange={(v) => set({ macroCols: v as "fwd+chg" | "chg" })}
            className="gap-1"
          >
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="fwd+chg" /> fwd + chg (thesis)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="chg" /> chg only (a genuine forecast)
            </label>
          </RadioGroup>
        </Field>
      )}
      <Field
        label="Horizon (quarters ahead)"
        hint="4 is the thesis horizon; 2 and 8 are robustness checks."
      >
        <RadioGroup
          value={String(spec.horizon)}
          onValueChange={(v) => set({ horizon: Number(v) as 2 | 4 | 8 })}
          className="flex gap-4"
        >
          {[4, 2, 8].map((h) => (
            <label key={h} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={String(h)} /> {h}
            </label>
          ))}
        </RadioGroup>
      </Field>
      <Field
        label="Ridge α"
        hint="1 is the thesis value (inputs standardised on the training rows)."
      >
        <select
          className={sel}
          value={spec.alpha}
          onChange={(e) => set({ alpha: Number(e.target.value) })}
        >
          {[0.1, 0.3, 1, 3, 10, 30, 100].map((a) => (
            <option key={a} value={a}>
              {a}
              {a === 1 ? " (thesis)" : ""}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
