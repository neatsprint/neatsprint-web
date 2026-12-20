import { describe, expect, it } from "vitest";

import { isHttpsRequest, sessionCookieNames } from "./cookie-names";

describe("session cookie names", () => {
  it("uses __Host- names only when the request is HTTPS", () => {
    expect(sessionCookieNames(true)).toEqual({
      access: "__Host-ns_access",
      refresh: "__Host-ns_refresh",
    });
    expect(sessionCookieNames(false)).toEqual({
      access: "ns_access",
      refresh: "ns_refresh",
    });
  });

  it("detects direct and proxied HTTPS", () => {
    expect(isHttpsRequest(new URL("https://app.example.com/"), new Headers())).toBe(true);
    expect(
      isHttpsRequest(
        new URL("http://internal:3000/"),
        new Headers({ "x-forwarded-proto": "https" }),
      ),
    ).toBe(true);
    expect(isHttpsRequest(new URL("http://localhost:3000/"), new Headers())).toBe(false);
  });
});
