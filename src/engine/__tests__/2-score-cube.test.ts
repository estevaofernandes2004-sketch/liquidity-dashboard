import { describe, expect, it } from "vitest";

import { checkCube } from "../validation";
import { loadData } from "./load";

// 2 · the simple reference and the realised values from the score cube equal model_a_table.csv within 1e-9
describe("2 · the simple reference and the realised values from the score cube equal model_a_table.csv within 1e-9", () => {
  for (const c of checkCube(loadData())) {
    it(`${c.label}: max |diff| ${c.maxAbsDiff.toExponential(2)} over ${c.compared} values (tolerance ${c.tolerance})`, () => {
      expect(c.compared).toBeGreaterThan(0);
      expect(c.maxAbsDiff).toBeLessThanOrEqual(c.tolerance);
      expect(c.pass).toBe(true);
    });
  }
});
