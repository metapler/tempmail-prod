import { describe, it, expect } from "vitest";
import {
  normalizeAddress,
  isAllowedLocalPart,
  isReservedLocalPart,
  generateRandomLocalPart,
  normalizeDomain,
  buildInboxUrl,
  sanitizeEmailHtml,
} from "./index";

describe("normalizeAddress", () => {
  it("normalizes and lowercases", () => {
    const result = normalizeAddress("  Test.User@Example.COM  ");
    expect(result.localPart).toBe("test.user");
    expect(result.domain).toBe("example.com");
    expect(result.address).toBe("test.user@example.com");
  });

  it("throws on missing @", () => {
    expect(() => normalizeAddress("testexample.com")).toThrow("exactly one @");
  });

  it("throws on multiple @", () => {
    expect(() => normalizeAddress("a@b@c.com")).toThrow("exactly one @");
  });
});

describe("isAllowedLocalPart", () => {
  it("allows valid local parts", () => {
    expect(isAllowedLocalPart("abc")).toBe(true);
    expect(isAllowedLocalPart("a.b-c_d")).toBe(true);
  });

  it("rejects invalid characters", () => {
    expect(isAllowedLocalPart("a@b")).toBe(false);
    expect(isAllowedLocalPart("A")).toBe(false); // uppercase not allowed raw
  });

  it("rejects consecutive dots", () => {
    expect(isAllowedLocalPart("a..b")).toBe(false);
  });
});

describe("isReservedLocalPart", () => {
  it("detects reserved words", () => {
    expect(isReservedLocalPart("admin")).toBe(true);
    expect(isReservedLocalPart("root")).toBe(true);
    expect(isReservedLocalPart("api")).toBe(true);
  });

  it("allows non-reserved", () => {
    expect(isReservedLocalPart("john")).toBe(false);
  });
});

describe("generateRandomLocalPart", () => {
  it("generates requested length", () => {
    const part = generateRandomLocalPart(12);
    expect(part).toHaveLength(12);
    expect(/^[a-z0-9]+$/.test(part)).toBe(true);
  });
});

describe("normalizeDomain", () => {
  it("trims and lowercases", () => {
    expect(normalizeDomain("  EXAMPLE.COM  ")).toBe("example.com");
  });
});

describe("buildInboxUrl", () => {
  it("builds correct URL", () => {
    expect(buildInboxUrl("https://mail.0xrains.com", "a@0xrains.com")).toBe(
      "https://mail.0xrains.com/inbox/a%400xrains.com"
    );
  });
});

describe("sanitizeEmailHtml", () => {
  it("removes script tags", () => {
    const html = '<p>Hello</p><script>alert(1)</script>';
    expect(sanitizeEmailHtml(html)).not.toContain("<script>");
  });

  it("removes on* attributes", () => {
    const html = '<img src="x" onerror="alert(1)">';
    expect(sanitizeEmailHtml(html)).not.toContain("onerror");
  });

  it("keeps safe tags", () => {
    const html = "<p><strong>Hello</strong></p>";
    expect(sanitizeEmailHtml(html)).toContain("<p>");
    expect(sanitizeEmailHtml(html)).toContain("<strong>Hello</strong>");
  });
});
