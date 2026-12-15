// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";

import { ProfileForm } from "./profile-form";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockReset();
});

function renderForm() {
  return render(
    <ToastProvider>
      <ProfileForm firstName="Ada" lastName="Lovelace" />
    </ToastProvider>,
  );
}

describe("ProfileForm", () => {
  it("saves first and last name and refreshes the shell", async () => {
    const listener = vi.fn();
    window.addEventListener("ns:profile-updated", listener);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { first_name: "Ada", last_name: "Byron" } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fireEvent.change(screen.getByLabelText("Last name"), { target: { value: "Byron" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));

    await waitFor(() => expect(listener).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/session/me");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ first_name: "Ada", last_name: "Byron" });
    window.removeEventListener("ns:profile-updated", listener);
  });

  it("requires a first name before calling the API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fireEvent.change(screen.getByLabelText("First name"), { target: { value: "   " } });
    expect(
      (screen.getByRole("button", { name: "Save name" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
