import { describe, expect, it } from "vitest";

import { isLegalSlug, legalDocuments } from "./legal";

describe("legal documents", () => {
  it("publishes terms, privacy and the DPA", () => {
    expect(Object.keys(legalDocuments).sort()).toEqual(["dpa", "privacy", "terms"]);
  });

  it("renders the policy heading from the stored markdown", () => {
    const document = legalDocuments.privacy;
    expect(document.markdown).toContain("# NeatSprint Privacy Policy");
    expect(document.markdown).toContain("## Your rights");
    expect(document.markdown).toContain("tamper-evident, not tamper-proof");
    expect(legalDocuments.terms.markdown).toContain("tamper-evident, not tamper-proof");
    expect(document.summary.length).toBeGreaterThan(10);
  });

  it("rejects unknown slugs", () => {
    expect(isLegalSlug("terms")).toBe(true);
    expect(isLegalSlug("../admin")).toBe(false);
  });
});
