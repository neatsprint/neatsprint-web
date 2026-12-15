// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrivacyNote } from "./privacy-note";

afterEach(cleanup);

describe("PrivacyNote", () => {
  it("shows only the heading and a clickable expand control at rest", () => {
    render(<PrivacyNote />);

    expect(screen.getByText("Your privacy")).toBeTruthy();
    expect(screen.queryByText("Privacy is on your side")).toBeNull();
    expect(screen.queryByRole("tooltip")).toBeNull();

    const toggle = screen.getByRole("button", { name: "Show privacy details" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens the privacy sentence in a tooltip when clicked and closes on a second click", () => {
    render(<PrivacyNote />);
    const toggle = screen.getByRole("button", { name: "Show privacy details" });

    fireEvent.click(toggle);

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toContain(
      "Screenshots pause when your timer stops. Review and delete them anytime within the window.",
    );
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-controls")).toBe(tooltip.id);
    expect(screen.getByRole("button", { name: "Hide privacy details" })).toBe(toggle);

    fireEvent.click(toggle);
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes the tooltip on Escape and on outside click", () => {
    render(
      <div>
        <PrivacyNote />
        <button type="button">Elsewhere</button>
      </div>,
    );
    const toggle = screen.getByRole("button", { name: "Show privacy details" });

    fireEvent.click(toggle);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole("button", { name: "Elsewhere" }));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("does not open on hover", () => {
    render(<PrivacyNote />);
    const toggle = screen.getByRole("button", { name: "Show privacy details" });
    const onMouseEnter = vi.fn();
    toggle.addEventListener("mouseenter", onMouseEnter);
    fireEvent.mouseEnter(toggle);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
