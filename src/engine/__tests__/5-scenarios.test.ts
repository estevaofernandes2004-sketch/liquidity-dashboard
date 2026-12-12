import { describe, expect, it } from "vitest";

import { checkScenarios } from "../validation";
import { loadData } from "./load";

// 5 · the ridge scenario deltas match the official scenarios
describe("5 · the ridge scenario deltas match the official scenarios", () => {
  for (const c of checkScenarios(loadData())) {
    it(`${c.label}: max |diff| ${c.maxAbsDiff.toExponential(2)} over ${c.compared} values (tolerance ${c.tolerance})`, () => {
      expect(c.compared).toBeGreaterThan(0);
      expect(c.maxAbsDiff).toBeLessThanOrEqual(c.tolerance);
      expect(c.pass).toBe(true);
    });
  }
});
