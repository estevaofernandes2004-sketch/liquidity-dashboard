import { describe, expect, it } from "vitest";

import { checkGbMenu } from "../validation";
import { loadData } from "./load";

// 6 · the official gradient-boosting menu entries equal the saved gradient-boosting forecasts
describe("6 · the official gradient-boosting menu entries equal the saved gradient-boosting forecasts", () => {
  for (const c of checkGbMenu(loadData())) {
    it(`${c.label}: max |diff| ${c.maxAbsDiff.toExponential(2)} over ${c.compared} values (tolerance ${c.tolerance})`, () => {
      expect(c.compared).toBeGreaterThan(0);
      expect(c.maxAbsDiff).toBeLessThanOrEqual(c.tolerance);
      expect(c.pass).toBe(true);
    });
  }
});
