// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NeatAiDrawer } from "./neat-ai-drawer";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("NeatAiDrawer", () => {
  it("renders nothing while closed", () => {
    render(<NeatAiDrawer open={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens as a right-hand dialog holding the assistant", () => {
    render(<NeatAiDrawer open onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: /Neat AI/ });
    expect(dialog).toBeTruthy();
    expect(screen.getByLabelText("Your question")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ask" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Summarise my week/ })).toBeTruthy();
  });

  it("closes on Escape and on the close button", () => {
    const onClose = vi.fn();
    render(<NeatAiDrawer open onClose={onClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("offers a project picker for drafts when there is no board context", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            data: [
              { id: "p-flow", key: "FLOWX", name: "FlowX" },
              { id: "p-auth", key: "AUTH", name: "Authentication" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    render(<NeatAiDrawer open onClose={vi.fn()} canDraft />);

    await waitFor(() =>
      expect(screen.getByLabelText("Project for the draft")).toBeTruthy(),
    );
    const picker = screen.getByLabelText("Project for the draft") as HTMLSelectElement;
    expect(picker.value).toBe("p-flow");
    expect(picker.options).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Draft an item/ })).toBeTruthy();
  });

  it("hides drafting entirely without the create permission", () => {
    render(<NeatAiDrawer open onClose={vi.fn()} canDraft={false} />);
    expect(screen.queryByRole("button", { name: /Draft an item/ })).toBeNull();
    expect(screen.queryByLabelText("Project for the draft")).toBeNull();
  });
});
