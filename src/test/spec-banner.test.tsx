import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EXPLORATORY_TEXT, SpecStatus } from "@/components/layout/Shell";
import { SpecProvider, useSpec } from "@/lib/spec";

function Change() {
  const { set } = useSpec();
  return <button onClick={() => set({ threshold: 0.6 })}>change threshold</button>;
}

describe("Specification status", () => {
  it("shows the badge, then the exploratory banner after a change, and Reset restores the official spec", () => {
    sessionStorage.clear();
    render(
      <SpecProvider>
        <SpecStatus />
        <Change />
      </SpecProvider>,
    );
    expect(screen.getByText("Official specification")).toBeTruthy();
    expect(screen.queryByText(EXPLORATORY_TEXT)).toBeNull();

    fireEvent.click(screen.getByText("change threshold"));
    expect(screen.getByText(EXPLORATORY_TEXT)).toBeTruthy();
    expect(EXPLORATORY_TEXT).toBe(
      "Exploratory run — not a thesis result. The thesis specification was fixed before results were seen.",
    );

    fireEvent.click(screen.getByText("Reset to official"));
    expect(screen.getByText("Official specification")).toBeTruthy();
    expect(screen.queryByText(EXPLORATORY_TEXT)).toBeNull();
  });
});
