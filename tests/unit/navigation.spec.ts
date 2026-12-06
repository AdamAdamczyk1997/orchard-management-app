import { describe, expect, it } from "vitest";
import { normalizeNextPath } from "@/lib/utils/navigation";

describe("normalizeNextPath", () => {
  it.each([
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/\\orchardlog.invalid",
    "/\t/example.com",
    "/\n/example.com",
    "/\r/example.com",
    "javascript:alert(1)",
    "dashboard",
    "",
    null,
    undefined,
  ])("rejects unsafe redirect target %j", (input) => {
    expect(normalizeNextPath(input, "/dashboard")).toBe("/dashboard");
  });

  it.each([
    "/",
    "/trees?page=2&is_active=true",
    "/plots/plot-id?section=A&row=12#row",
    "/activities?search=https%3A%2F%2Fexample.com",
  ])("preserves an internal target %s", (input) => {
    expect(normalizeNextPath(input)).toBe(input);
  });
});
