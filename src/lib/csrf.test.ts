import { describe, expect, it } from "vitest";

import { isSameOriginRequest } from "./csrf";

function headers(values: Record<string, string> = {}): Headers {
  return new Headers(values);
}

describe("isSameOriginRequest", () => {
  it("accepts matching Origin and Referer", () => {
    expect(
      isSameOriginRequest({
        url: "http://localhost:3000/api/session/projects",
        headers: headers({ origin: "http://localhost:3000" }),
      }),
    ).toBe(true);
    expect(
      isSameOriginRequest({
        url: "https://app.example.com/api/session/me",
        headers: headers({ referer: "https://app.example.com/me" }),
      }),
    ).toBe(true);
  });

  it("rejects cross-site, opaque, missing or malformed sources", () => {
    const cases = [
      headers({ origin: "https://evil.example" }),
      headers({ origin: "null" }),
      headers({ origin: "not a url" }),
      headers(),
    ];
    for (const value of cases) {
      expect(
        isSameOriginRequest({
          url: "https://app.example.com/api/session/me",
          headers: value,
        }),
      ).toBe(false);
    }
  });

  it("honours TLS-terminating proxy headers", () => {
    expect(
      isSameOriginRequest({
        url: "http://internal:3000/api/session/projects",
        headers: headers({
          origin: "https://app.example.com",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "app.example.com",
        }),
      }),
    ).toBe(true);
  });
});
