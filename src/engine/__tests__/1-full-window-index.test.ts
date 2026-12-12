import { describe, expect, it } from "vitest";

import { checkFullWindow } from "../validation";
import { loadData } from "./load";

// 1 · the default full-window index equals the official values within 1e-9
describe("1 · the default full-window index equals the official values within 1e-9", () => {
  for (const c of checkFullWindow(loadData())) {
    it(`${c.label}: max |diff| ${c.maxAbsDiff.toExponential(2)} over ${c.compared} values (tolerance ${c.tolerance})`, () => {
      expect(c.compared).toBeGreaterThan(0);
      expect(c.maxAbsDiff).toBeLessThanOrEqual(c.tolerance);
      expect(c.pass).toBe(true);
    });
  }
});
