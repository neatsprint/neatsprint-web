import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
const gatewayFetch = vi.fn();

vi.mock("@/lib/session", () => ({
  getAccessToken: () => getAccessToken(),
  gatewayFetch: (...args: unknown[]) => gatewayFetch(...args),
}));

import { GET, POST } from "./route";

function post(body: unknown): Request {
  return new Request("http://localhost/api/session/projects", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  getAccessToken.mockReset();
  gatewayFetch.mockReset();
  getAccessToken.mockResolvedValue("session-token");
});

describe("projects BFF route", () => {
  it("still lists projects for the assistant draft picker", async () => {
    gatewayFetch.mockResolvedValue(
      new Response(JSON.stringify({ data: [{ key: "AUTH" }] }), { status: 200 }),
    );

    const response = await GET();

    expect(gatewayFetch).toHaveBeenCalledWith("/tasks/projects", {}, "session-token");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: [{ key: "AUTH" }] });
  });

  it("forwards a project create to the task service", async () => {
    gatewayFetch.mockResolvedValue(
      new Response(JSON.stringify({ data: { key: "AUTH" } }), { status: 201 }),
    );

    const response = await POST(
      post({
        name: "Authentication",
        key: "auth",
        description: "Sign-in",
        start_date: "2026-01-05",
        end_date: "2026-03-27",
      }),
    );

    expect(gatewayFetch).toHaveBeenCalledWith(
      "/tasks/projects",
      {
        method: "POST",
        body: JSON.stringify({
          name: "Authentication",
          key: "AUTH",
          description: "Sign-in",
          start_date: "2026-01-05",
          end_date: "2026-03-27",
        }),
      },
      "session-token",
    );
    expect(response.status).toBe(201);
  });

  it("sends nulls when the optional dates are omitted", async () => {
    gatewayFetch.mockResolvedValue(new Response("{}", { status: 201 }));

    await POST(post({ name: "Authentication", key: "AUTH" }));

    const [, init] = gatewayFetch.mock.calls[0] as [string, RequestInit, string];
    expect(JSON.parse(String(init.body))).toEqual({
      name: "Authentication",
      key: "AUTH",
      description: null,
      start_date: null,
      end_date: null,
    });
  });

  it("rejects a create without a name or key before calling the gateway", async () => {
    const response = await POST(post({ name: "Authentication" }));

    expect(response.status).toBe(422);
    expect(gatewayFetch).not.toHaveBeenCalled();
  });

  it("reports an unauthenticated create without calling the gateway", async () => {
    getAccessToken.mockResolvedValue(null);

    const response = await POST(post({ name: "Authentication", key: "AUTH" }));

    expect(response.status).toBe(401);
    expect(gatewayFetch).not.toHaveBeenCalled();
  });
});
