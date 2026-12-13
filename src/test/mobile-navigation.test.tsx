import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, onClick }: { to: string; children: ReactNode; onClick?: () => void }) => (
    <a
      href={to}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));

import { Header } from "@/components/layout/Shell";

describe("Mobile page navigation", () => {
  it("opens and closes with the menu control and exposes every page destination", () => {
    render(<Header />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const navigation = within(screen.getByRole("navigation", { name: "Pages" }));
    for (const [name, path] of [
      ["Overview", "/overview"],
      ["Index explorer", "/explorer"],
      ["Components", "/components"],
      ["Forecasting", "/forecasting"],
      ["Scenarios", "/scenarios"],
      ["Method & data", "/method"],
    ] as const) {
      expect(navigation.getByRole("link", { name })).toHaveAttribute("href", path);
    }
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("closes after choosing a page", () => {
    render(<Header />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("link", { name: "Overview" }));
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("closes with Escape and returns focus to the menu control", () => {
    render(<Header />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    fireEvent.click(toggle);
    fireEvent.keyDown(screen.getByRole("navigation"), { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });
});
