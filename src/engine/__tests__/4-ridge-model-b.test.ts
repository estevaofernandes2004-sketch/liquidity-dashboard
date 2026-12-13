import { describe, expect, it } from "vitest";

import { checkModelB } from "../validation";
import { loadData } from "./load";

// 4 · ridge Model B (the four thesis variables) equals the official ridge forecasts within 1e-6
describe("4 · ridge Model B (the four thesis variables) equals the official ridge forecasts within 1e-6", () => {
  for (const c of checkModelB(loadData())) {
    it(`${c.label}: max |diff| ${c.maxAbsDiff.toExponential(2)} over ${c.compared} values (tolerance ${c.tolerance})`, () => {
      expect(c.compared).toBeGreaterThan(0);
      expect(c.maxAbsDiff).toBeLessThanOrEqual(c.tolerance);
      expect(c.pass).toBe(true);
    });
  }
});
