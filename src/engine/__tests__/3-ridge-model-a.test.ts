import { describe, expect, it } from "vitest";

import { checkModelA } from "../validation";
import { loadData } from "./load";

// 3 · ridge Model A equals the official ridge forecasts within 1e-6, and the RMSE per round matches
describe("3 · ridge Model A equals the official ridge forecasts within 1e-6, and the RMSE per round matches", () => {
  for (const c of checkModelA(loadData())) {
    it(`${c.label}: max |diff| ${c.maxAbsDiff.toExponential(2)} over ${c.compared} values (tolerance ${c.tolerance})`, () => {
      expect(c.compared).toBeGreaterThan(0);
      expect(c.maxAbsDiff).toBeLessThanOrEqual(c.tolerance);
      expect(c.pass).toBe(true);
    });
  }
});
