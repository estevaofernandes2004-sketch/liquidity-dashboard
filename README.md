# Portugal Housing Liquidity Tool

A public dashboard for the thesis _A Machine Learning-Based Real Estate Liquidity Risk Index for Portugal_
(Nova SBE Field Lab; Estêvão Fernandes and António Santos, advisor Miguel Matos). It shows the full-window index (regions, mainland, municipalities), its components,
the forecasting results (Model A, and Model B with the four thesis variables: mortgage rate, unemployment,
foreign demand, credit standards) and the scenarios. Visitors can also re-run the index and the
ridge forecasts with other settings, in their browser.

With the default settings every page shows the thesis results ("Official specification" badge). Any
change of specification shows a persistent banner — _Exploratory run — not a thesis result. The thesis
specification was fixed before results were seen._ — with a **Reset to official** button.

The project is hosted on [Lovable](https://lovable.dev/projects/6b683dad-a5e4-4c43-9518-f7d8983534cd)
and built here: pushing to `main` syncs it back to Lovable.

## The rule

**Anything that changes a calculation is done here, in this repository, with the tests run — never in
the Lovable editor.** That covers `src/engine/`, `public/data/` and `src/lib/derive.ts`. Lovable is fine
for layout, text and styling.

## Pages

| Route          | Content                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | Landing page: what the tool is, what you can do, how to read it, credits                                                                    |
| `/overview`    | Overview: mainland index, latest quarter per region, how to read the ruler                                                                  |
| `/explorer`    | Index explorer: level, components, weights, minimum components, flag threshold, period; heatmap, breadth, ranking                           |
| `/components`  | The score of each component by unit and quarter                                                                                             |
| `/forecasting` | Official Model A / Model B results (ridge and gradient boosting, municipal extension read-only), then an interactive ridge panel (regional) |
| `/scenarios`   | Official scenarios, then your own ridge scenario                                                                                            |
| `/method`      | Sources, rules, naming, data manifest                                                                                                       |
| `/validation`  | Hidden page: the engine against the official outputs, in the browser                                                                        |

Every chart has a table view and PNG and CSV downloads.

## Data

The app reads static JSON files in `public/data/`, written by
`liquidity_risk_index/export_dashboard_data.ipynb` in the thesis folder. They hold **derived data only**:
component scores as exact integers on the ruler (`k` and the ruler size `N`; score = k / 2N), the index,
changes of the macro variables, and the saved model outputs.

As a precaution (the redistribution terms of the SIR data have not been confirmed, and anything in a
published app can be downloaded), the app does not contain raw SIR figures. It contains only the component
scores used in the thesis (each component's mid-ECDF score on the ruler, as produced by `lri_v4.py`). The
notebook refuses to write a file that contains a raw field.

To regenerate the data after a change in the thesis:

1. Run `liquidity_risk_index/export_dashboard_data.ipynb` top to bottom (Python 3.12, pandas 2.3.2,
   numpy 2.1.3, scikit-learn 1.6.1, scipy 1.16.2). Its asserts check the export against the official
   outputs: the index, the simple reference and realised value, the macro columns, the README's Model A
   verdict and the gradient-boosting forecasts. If one fails, it stops.
2. Run `bun run test` here.
3. Commit `public/data/` together with any engine change.

`public/data/manifest.json` records the date, the package versions, the settings and the SHA-256 of every
file read.

## Code

```
src/engine/       pure TypeScript, no React: index, score cube, ridge, rounds and verdicts, scenarios
src/engine/__tests__/   Vitest: the engine against the official outputs
src/lib/          data loading, the specification state, palette, glue between engine and pages
src/components/   charts (viz/), controls, page layout
src/routes/       one file per page (TanStack Start file routes; routeTree.gen.ts is generated)
```

The ridge regression reproduces `ml_v4.py` exactly (standardisation with ddof 0, scikit-learn's centring,
α = 1, logit target clipped to [0.01, 0.99]). Gradient boosting is not recomputed in the browser: the
combinations offered are precomputed in Python (`gb_menu.json`); others show ridge only.

## Development

You need [Bun](https://bun.sh).

```sh
bun install
bun run dev      # local server; the address is printed in the terminal
bun run test     # Vitest: engine against the official outputs, within 1e-9 (index) and 1e-6 (models)
bun run build
```

Before pushing to `main`: `bun run test` and `bun run build` must pass, and `bunx tsc --noEmit` must be
clean. Never force-push or rewrite pushed history (see `AGENTS.md`).
