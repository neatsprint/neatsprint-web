import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
const gatewayFetch = vi.fn();

vi.mock("@/lib/session", () => ({
  getAccessToken: () => getAccessToken(),
  gatewayFetch: (...args: unknown[]) => gatewayFetch(...args),
}));

import { POST } from "./route";

function post(body: unknown): Request {
  return new Request("http://localhost/api/session/me/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  getAccessToken.mockReset();
  gatewayFetch.mockReset();
  getAccessToken.mockResolvedValue("session-token");
});

describe("password change BFF route", () => {
  it("forwards the current and new password to IAM", async () => {
    gatewayFetch.mockResolvedValue(new Response(null, { status: 204 }));

    const response = await POST(
      post({ current_password: "OldPassword1", new_password: "NewPassword2" }),
    );

    expect(gatewayFetch).toHaveBeenCalledWith(
      "/auth/me/password",
      {
        method: "POST",
        body: JSON.stringify({
          current_password: "OldPassword1",
          new_password: "NewPassword2",
        }),
      },
      "session-token",
    );
    expect(response.status).toBe(204);
  });

  it("passes IAM problem details through unchanged", async () => {
    gatewayFetch.mockResolvedValue(
      new Response(JSON.stringify({ code: "invalid_password", detail: "The current password is not correct." }), {
        status: 403,
      }),
    );

    const response = await POST(
      post({ current_password: "Wrong", new_password: "NewPassword2" }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "invalid_password" });
  });

  it("rejects an unauthenticated request", async () => {
    getAccessToken.mockResolvedValue(null);
    const response = await POST(post({ current_password: "a", new_password: "b" }));
    expect(response.status).toBe(401);
    expect(gatewayFetch).not.toHaveBeenCalled();
  });
});
