// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";

import { DeviceTrustActions } from "./device-trust-actions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderActions(trustLevel: string) {
  return render(
    <ToastProvider>
      <DeviceTrustActions
        deviceId="11111111-1111-7111-8111-111111111111"
        deviceName="Laptop"
        trustLevel={trustLevel}
      />
    </ToastProvider>,
  );
}

describe("DeviceTrustActions", () => {
  it("approves a standard device as managed", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { trust_level: "MANAGED" } }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderActions("STANDARD");

    fireEvent.click(screen.getByRole("button", { name: "Approve as managed" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "/api/session/monitor/admin/devices/11111111-1111-7111-8111-111111111111/trust",
    );
    expect(JSON.parse(String(init.body))).toEqual({ trust_level: "MANAGED" });
    expect(await screen.findByText("Device approved")).toBeTruthy();
  });

  it("revokes managed trust and shows server errors", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "This device was revoked." }), { status: 409 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderActions("MANAGED");

    fireEvent.click(screen.getByRole("button", { name: "Revoke managed trust" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ trust_level: "STANDARD" });

    fireEvent.click(screen.getByRole("button", { name: "Revoke managed trust" }));
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("alert")
          .some((element) => element.textContent?.includes("This device was revoked.")),
      ).toBe(true),
    );
  });
});
