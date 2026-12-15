// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { AVATAR_MAX_BYTES } from "@/lib/avatar";

import { ProfileAvatar } from "./profile-avatar";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockReset();
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
});

function renderAvatar(hasAvatar = false) {
  return render(
    <ToastProvider>
      <ProfileAvatar name="Ada Lovelace" email="ada@acme-labs.com" hasAvatar={hasAvatar} />
    </ToastProvider>,
  );
}

function okJson(data: unknown) {
  return { ok: true, status: 200, json: async () => ({ data }) };
}

describe("ProfileAvatar", () => {
  it("shows initials until a picture is set, then the stored image", () => {
    const { container, rerender } = renderAvatar(false);
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("AL")).toBeTruthy();

    rerender(
      <ToastProvider>
        <ProfileAvatar name="Ada Lovelace" email="ada@acme-labs.com" hasAvatar />
      </ToastProvider>,
    );
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/api/session/me/avatar");
  });

  it("uploads a chosen file through presign, PUT and confirm", async () => {
    const listener = vi.fn();
    window.addEventListener("ns:profile-updated", listener);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        okJson({ upload_url: "https://storage.example/put", object_key: "tenant/t/avatars/u/a.png" }),
      )
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce(okJson({ avatar_url: "/api/v1/iam/users/u/avatar" }));
    vi.stubGlobal("fetch", fetchMock);
    renderAvatar(false);

    const file = new File(["picture"], "ada.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Choose a profile picture"), {
      target: { files: [file] },
    });

    await waitFor(() => expect(listener).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const calls = fetchMock.mock.calls as Array<[string, RequestInit]>;
    expect(calls[0]?.[0]).toBe("/api/session/me/avatar/presign");
    expect(JSON.parse(String(calls[0]?.[1].body))).toEqual({
      content_type: "image/png",
    });
    expect(calls[1]?.[0]).toBe("https://storage.example/put");
    expect(calls[1]?.[1].method).toBe("PUT");
    expect(calls[2]?.[0]).toBe("/api/session/me/avatar/confirm");
    expect(JSON.parse(String(calls[2]?.[1].body))).toEqual({
      object_key: "tenant/t/avatars/u/a.png",
    });
    window.removeEventListener("ns:profile-updated", listener);
  });

  it("rejects an unsupported file before calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderAvatar(false);

    const file = new File(["gif"], "ada.gif", { type: "image/gif" });
    fireEvent.change(screen.getByLabelText("Choose a profile picture"), {
      target: { files: [file] },
    });

    expect(await screen.findByText("Choose a PNG, JPEG or WebP image.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an image larger than 5 MB", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderAvatar(false);

    const file = new File([new Uint8Array(AVATAR_MAX_BYTES + 1)], "big.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(screen.getByLabelText("Choose a profile picture"), {
      target: { files: [file] },
    });

    expect(await screen.findByText("Choose an image smaller than 5 MB.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers the camera only when the browser can open one", async () => {
    renderAvatar(false);
    expect(screen.queryByRole("button", { name: "Take a photo" })).toBeNull();

    cleanup();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
    renderAvatar(false);
    expect(await screen.findByRole("button", { name: "Take a photo" })).toBeTruthy();
  });

  it("shows the server's message when an upload step fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ detail: "Object storage is not configured." }),
      }),
    );
    renderAvatar(false);

    const file = new File(["picture"], "ada.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose a profile picture"), {
      target: { files: [file] },
    });

    expect(await screen.findByText("Object storage is not configured.")).toBeTruthy();
  });
});
