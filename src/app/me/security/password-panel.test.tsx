// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";

import { PasswordPanel } from "./password-panel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPanel(hasPassword = true) {
  return render(
    <ToastProvider>
      <PasswordPanel hasPassword={hasPassword} />
    </ToastProvider>,
  );
}

describe("PasswordPanel", () => {
  it("refuses a confirmation mismatch without calling the API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPanel();

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "OldPassword1" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewPassword2" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "Different3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));

    expect(screen.getByRole("alert").textContent).toContain("do not match");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the change and clears the fields", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    renderPanel();

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "OldPassword1" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewPassword2" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "NewPassword2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/session/me/password");
    expect(JSON.parse(String(init.body))).toEqual({
      current_password: "OldPassword1",
      new_password: "NewPassword2",
    });
    await waitFor(() =>
      expect((screen.getByLabelText("Current password") as HTMLInputElement).value).toBe(""),
    );
  });

  it("shows the server message for a wrong current password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "The current password is not correct." }), {
        status: 403,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPanel();

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "WrongPassword1" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewPassword2" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "NewPassword2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "The current password is not correct.",
      ),
    );
  });

  it("hides the form for a Google-only account", () => {
    renderPanel(false);
    expect(screen.queryByRole("button", { name: "Update password" })).toBeNull();
    expect(screen.getByText(/signs in with Google/)).toBeTruthy();
  });
});
