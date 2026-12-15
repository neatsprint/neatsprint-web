import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
const getProfile = vi.fn();
const gatewayFetch = vi.fn();

vi.mock("@/lib/session", () => ({
  getAccessToken: () => getAccessToken(),
  getProfile: () => getProfile(),
  gatewayFetch: (...args: unknown[]) => gatewayFetch(...args),
}));

import { GET, PATCH } from "./route";

function patch(body: unknown): Request {
  return new Request("http://localhost/api/session/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  getAccessToken.mockReset();
  getProfile.mockReset();
  gatewayFetch.mockReset();
});

describe("me BFF route", () => {
  it("returns the profile for the header menu", async () => {
    getProfile.mockResolvedValue({ email: "ada@acme-labs.com", full_name: "Ada Lovelace" });
    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { email: "ada@acme-labs.com", full_name: "Ada Lovelace" },
    });
  });

  it("forwards a name change to IAM", async () => {
    getAccessToken.mockResolvedValue("session-token");
    gatewayFetch.mockResolvedValue(
      new Response(JSON.stringify({ data: { full_name: "Ada Byron" } }), { status: 200 }),
    );

    const response = await PATCH(patch({ first_name: "Ada", last_name: "Byron" }));

    expect(gatewayFetch).toHaveBeenCalledWith(
      "/auth/me",
      { method: "PATCH", body: JSON.stringify({ first_name: "Ada", last_name: "Byron" }) },
      "session-token",
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { full_name: "Ada Byron" } });
  });

  it("rejects an unauthenticated name change", async () => {
    getAccessToken.mockResolvedValue(null);
    const response = await PATCH(patch({ first_name: "Ada", last_name: "Byron" }));
    expect(response.status).toBe(401);
    expect(gatewayFetch).not.toHaveBeenCalled();
  });
});
