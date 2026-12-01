import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/lib/next-path";

describe("safeNextPath", () => {
  it("keeps same-origin paths", () => {
    expect(safeNextPath("/device?code=K7NP-4Q9M")).toBe("/device?code=K7NP-4Q9M");
    expect(safeNextPath("/projects/123/backlog")).toBe("/projects/123/backlog");
    expect(safeNextPath("/device%3Fcode%3DK7NP-4Q9M")).toBe("/device?code=K7NP-4Q9M");
  });

  it("falls back for absolute and protocol-relative targets", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example/path")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("/%2F%2Fevil.example")).toBe("/");
  });

  it("falls back for empty or malformed values", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath("device")).toBe("/");
    expect(safeNextPath("/%E0%A4%A")).toBe("/");
    expect(safeNextPath("/../../etc/passwd")).toBe("/");
  });

  it("honours a custom fallback", () => {
    expect(safeNextPath("https://evil.example", "/login")).toBe("/login");
    expect(safeNextPath(null, "")).toBe("");
  });
});
