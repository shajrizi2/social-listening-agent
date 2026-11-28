import { describe, expect, it } from "vitest";
import { searchInputSchema } from "./search-input";

describe("search input", () => {
  it("trims, splits and deduplicates terms without splitting phrases", () => {
    expect(searchInputSchema.parse({ keywords: " new baby, #newhome\nNEW BABY,, " })).toEqual(["new baby", "#newhome"]);
  });

  it.each(["", " , \n", "a,b,c,d,e,f", "x".repeat(81), "x".repeat(501)])("rejects invalid input %s", (keywords) => {
    expect(searchInputSchema.safeParse({ keywords }).success).toBe(false);
  });

  it("rejects malformed request types", () => {
    expect(searchInputSchema.safeParse({ keywords: ["baby"] }).success).toBe(false);
  });
});
