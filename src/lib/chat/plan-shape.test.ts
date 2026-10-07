import { describe, expect, it } from "vitest";
import { normalisePlan } from "./plan-shape";

describe("normalisePlan", () => {
  /** The stored plan that crashed the plan page on 2026-10-07, trimmed. */
  it("coerces a plan stored with every value as a string", () => {
    expect(
      normalisePlan({
        title: "B-School Competition Discovery Portal",
        p0: "A searchable, filterable directory, an automated daily scraper",
        p1: "Accounts; bookmarks",
        techNeededNow: "true",
        buildEstimateDays: "7",
        tier: "stackReason",
        whatToSortFirst: "Reliable scraping workflows.",
      }),
    ).toEqual({
      title: "B-School Competition Discovery Portal",
      p0: [{ feature: "A searchable, filterable directory, an automated daily scraper", why: "" }],
      p1: [
        { feature: "Accounts", why: "" },
        { feature: "bookmarks", why: "" },
      ],
      techNeededNow: true,
      buildEstimateDays: 7,
      whatToSortFirst: ["Reliable scraping workflows."],
    });
  });

  it("leaves a well-formed plan alone", () => {
    const good = {
      title: "Tutoring marketplace",
      techNeededNow: false,
      p0: [{ feature: "Booking", why: "The core transaction" }],
      whatToSortFirst: ["Pricing"],
      tier: 1,
      stack: "nextjs-supabase",
      modules: ["06-files"],
    };
    expect(normalisePlan(good)).toEqual(good);
  });

  it("returns null for anything that is not a plan object", () => {
    expect(normalisePlan(null)).toBeNull();
    expect(normalisePlan("plan")).toBeNull();
    expect(normalisePlan([])).toBeNull();
  });
});
