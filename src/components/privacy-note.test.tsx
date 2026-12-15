// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrivacyNote } from "./privacy-note";

afterEach(cleanup);

describe("PrivacyNote", () => {
  it("keeps only the heading visible and explains the promise in a tooltip", () => {
    render(<PrivacyNote />);

    expect(screen.getByText("Privacy is on your side")).toBeTruthy();
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toContain(
      "Screenshots pause when your timer stops. Review and delete them anytime within the window.",
    );

    const info = screen.getByRole("button", { name: "How screenshot privacy works" });
    expect(info.getAttribute("aria-describedby")).toBe(tooltip.id);
    expect(tooltip.classList.contains("opacity-0")).toBe(true);
  });

  it("reveals the tooltip on click and hides it again", () => {
    render(<PrivacyNote />);
    const info = screen.getByRole("button", { name: "How screenshot privacy works" });
    const tooltip = screen.getByRole("tooltip");

    fireEvent.click(info);
    expect(tooltip.classList.contains("opacity-100")).toBe(true);

    fireEvent.click(info);
    expect(tooltip.classList.contains("opacity-100")).toBe(false);
  });
});
