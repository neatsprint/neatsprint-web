// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CameraDialog } from "./camera-dialog";

afterEach(() => {
  cleanup();
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
});

describe("CameraDialog", () => {
  it("explains when the browser has no camera and closes on Escape", async () => {
    const onClose = vi.fn();
    render(<CameraDialog onClose={onClose} onCapture={() => {}} />);

    expect(await screen.findByText(/This browser cannot reach a camera/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Capture" }) as HTMLButtonElement).disabled,
    ).toBe(true);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("explains when camera access is refused", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    render(<CameraDialog onClose={() => {}} onCapture={() => {}} />);

    expect(
      await screen.findByText(/The camera could not start. Allow camera access/),
    ).toBeTruthy();
  });
});
