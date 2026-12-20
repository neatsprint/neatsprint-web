import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { middleware } from "./middleware";

function jwt(expiresInSeconds: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expiresInSeconds }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${payload}.signature`;
}

function request(
  path: string,
  cookies: Record<string, string> = {},
  init: { method?: string; headers?: Record<string, string> } = {},
): NextRequest {
  const header = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  const headers = new Headers(init.headers);
  if (header) headers.set("cookie", header);
  return new NextRequest(new URL(path, "http://localhost:3000"), {
    method: init.method ?? "GET",
    headers,
  });
}

function refreshed(access: string, refresh: string): Response {
  return new Response(JSON.stringify({ data: { access_token: access, refresh_token: refresh } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("session middleware", () => {
  it("refreshes an expiring access token on an ordinary page", async () => {
    fetchMock.mockResolvedValue(refreshed("new-access", "rotated-1"));

    const response = await middleware(
      request("/projects", { ns_access: jwt(-10), ns_refresh: "page-refresh" }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/auth/refresh");
    expect(JSON.parse(String(init.body))).toEqual({ refresh_token: "page-refresh" });
    expect(response.headers.get("x-middleware-next")).toBe("1");
    const cookies = response.headers.get("set-cookie") ?? "";
    expect(cookies).toContain("ns_access=new-access");
    expect(cookies).toContain("ns_refresh=rotated-1");
  });

  it("does not rotate twice when two requests race with the same token", async () => {
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => setTimeout(() => resolve(refreshed("a2", "r2-rotated")), 10)),
    );

    const [first, second] = await Promise.all([
      middleware(request("/projects", { ns_access: jwt(-5), ns_refresh: "race-token" })),
      middleware(request("/timesheet", { ns_access: jwt(-5), ns_refresh: "race-token" })),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const response of [first, second]) {
      expect(response.headers.get("set-cookie") ?? "").toContain("ns_access=a2");
    }
  });

  it("reuses the rotated pair for a request that arrives just after the refresh", async () => {
    fetchMock.mockResolvedValue(refreshed("late-access", "late-rotated"));

    await middleware(request("/projects", { ns_access: jwt(-5), ns_refresh: "late-token" }));
    const second = await middleware(
      request("/reports", { ns_access: jwt(-5), ns_refresh: "late-token" }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.headers.get("set-cookie") ?? "").toContain("ns_refresh=late-rotated");
  });

  it("keeps a valid access token without calling IAM", async () => {
    const response = await middleware(
      request("/projects", { ns_access: jwt(600), ns_refresh: "unused" }),
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("lets public pages load without a session", async () => {
    for (const path of ["/login", "/forgot-password", "/legal/privacy"]) {
      const response = await middleware(request(path));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a signed-out navigation to sign in, remembering the path", async () => {
    const response = await middleware(request("/projects"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fprojects",
    );
  });

  it("passes API calls through when there is no session so the handler answers", async () => {
    const response = await middleware(request("/api/session/projects"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clears the cookies when IAM rejects the refresh token", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: "refresh_reuse" }), { status: 401 }),
    );

    const response = await middleware(
      request("/projects", { ns_access: jwt(-5), ns_refresh: "revoked-token" }),
    );

    expect(response.status).toBe(307);
    const cookies = response.headers.get("set-cookie") ?? "";
    expect(cookies).toContain("ns_access=;");
    expect(cookies).toContain("ns_refresh=;");
    expect(cookies).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/);
  });

  it("blocks cross-site cookie-authenticated mutations", async () => {
    const response = await middleware(
      request(
        "/api/session/projects",
        { ns_access: jwt(600), ns_refresh: "unused" },
        { method: "POST", headers: { origin: "https://evil.example" } },
      ),
    );

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code?: string };
    expect(body.code).toBe("csrf_failed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects mutations missing both Origin and Referer", async () => {
    const response = await middleware(
      request(
        "/api/session/me",
        { ns_access: jwt(600), ns_refresh: "unused" },
        { method: "PATCH" },
      ),
    );

    expect(response.status).toBe(403);
  });

  it("allows same-origin mutations with Origin or Referer", async () => {
    const withOrigin = await middleware(
      request(
        "/api/session/projects",
        { ns_access: jwt(600), ns_refresh: "unused" },
        { method: "POST", headers: { origin: "http://localhost:3000" } },
      ),
    );
    expect(withOrigin.headers.get("x-middleware-next")).toBe("1");

    const withReferer = await middleware(
      request(
        "/api/session/projects",
        { ns_access: jwt(600), ns_refresh: "unused" },
        { method: "DELETE", headers: { referer: "http://localhost:3000/projects" } },
      ),
    );
    expect(withReferer.headers.get("x-middleware-next")).toBe("1");
  });

  it("uses __Host- session cookies behind HTTPS and refreshes them", async () => {
    fetchMock.mockResolvedValue(refreshed("new-access", "rotated-host"));

    const response = await middleware(
      request(
        "/projects",
        { "__Host-ns_access": jwt(-10), "__Host-ns_refresh": "host-refresh" },
        { headers: { "x-forwarded-proto": "https" } },
      ),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ refresh_token: "host-refresh" });
    const cookies = response.headers.get("set-cookie") ?? "";
    expect(cookies).toContain("__Host-ns_access=new-access");
    expect(cookies).toContain("__Host-ns_refresh=rotated-host");
    expect(cookies).toMatch(/Secure/);
  });

  it("does not discard a session when IAM is temporarily unavailable", async () => {
    fetchMock.mockResolvedValue(new Response("upstream down", { status: 503 }));

    const response = await middleware(
      request("/projects", { ns_access: jwt(-5), ns_refresh: "healthy-token" }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
