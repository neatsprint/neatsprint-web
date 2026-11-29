import { describe, expect, it } from "vitest";

import { GET } from "./route";

async function call(status: string) {
  return GET(new Request(`http://localhost/api/problem/${status}`), {
    params: Promise.resolve({ status }),
  });
}

describe("gateway problem page", () => {
  it("returns an RFC 7807 body for a 429 with a retry hint", async () => {
    const response = await call("429");
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(response.headers.get("retry-after")).toBe("60");
    expect(body).toMatchObject({
      type: "https://docs.neatsprint.com/errors/rate_limited",
      title: "Too many requests",
      status: 429,
      code: "rate_limited",
    });
    expect(typeof body.detail).toBe("string");
  });

  it.each([
    ["502", "Bad gateway"],
    ["503", "Service unavailable"],
    ["504", "Gateway timeout"],
  ])("returns a problem page for %s", async (status, title) => {
    const response = await call(status);
    const body = await response.json();

    expect(response.status).toBe(Number(status));
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(response.headers.get("retry-after")).toBeNull();
    expect(body).toMatchObject({
      type: "https://docs.neatsprint.com/errors/dependency_unavailable",
      title,
      status: Number(status),
      code: "dependency_unavailable",
    });
  });

  it("maps unsupported statuses to a 503 problem page", async () => {
    const response = await call("418");

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: 503,
      code: "dependency_unavailable",
    });
  });
});
