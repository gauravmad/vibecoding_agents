import { describe, expect, it } from "vitest";

import { crossesIstDay, istDay, istFull, istShortDay, istTime, relativeAgo } from "@/lib/time";

/**
 * These pin the offset rather than the formatting.
 *
 * The value of the module is that a timestamp means IST no matter where the code runs, so the
 * assertions are all "this UTC instant is that IST wall-clock time". Exact punctuation is left
 * loose where ICU versions disagree; the numbers are not.
 */
describe("istTime", () => {
  it("adds five and a half hours", () => {
    expect(istTime("2026-08-22T11:01:00Z")).toBe("4:31 pm");
  });

  it("handles the half-hour carry across the top of the hour", () => {
    // 18:45 UTC + 5:30 = 00:15 the NEXT day. An offset of whole hours would have given 23:45.
    expect(istTime("2026-08-21T18:45:00Z")).toBe("12:15 am");
  });

  it("renders midnight and noon as twelve, not zero", () => {
    expect(istTime("2026-08-21T18:30:00Z")).toBe("12:00 am");
    expect(istTime("2026-08-22T06:30:00Z")).toBe("12:00 pm");
  });

  it("does not shift for daylight saving — IST has none", () => {
    // Same wall clock in January and July, which is only true without DST.
    expect(istTime("2026-01-15T11:01:00Z")).toBe("4:31 pm");
    expect(istTime("2026-07-15T11:01:00Z")).toBe("4:31 pm");
  });
});

describe("istDay", () => {
  it("rolls the date at IST midnight, not UTC midnight", () => {
    // 21:00 UTC on the 21st is already 02:30 on the 22nd in India.
    expect(istDay("2026-08-21T21:00:00Z")).toBe("22 Aug 2026");
    expect(istDay("2026-08-21T18:00:00Z")).toBe("21 Aug 2026");
  });
});

describe("istShortDay", () => {
  it("reads as a day and a three-letter month, September included", () => {
    // en-IN ICU spells September "Sept"; this label must not depend on which ICU is running.
    expect(istShortDay("2026-09-12T06:00:00Z")).toBe("12 Sep");
  });

  it("rolls at IST midnight", () => {
    expect(istShortDay("2026-09-11T19:00:00Z")).toBe("12 Sep");
  });
});

describe("crossesIstDay", () => {
  it("is false for two instants inside one IST day", () => {
    expect(crossesIstDay("2026-08-22T04:00:00Z", "2026-08-22T13:00:00Z")).toBe(false);
  });

  it("is true across IST midnight even when the UTC date is unchanged", () => {
    // Both are 21 Aug in UTC; in IST the second is already the 22nd. Subtracting the two
    // timestamps and comparing UTC dates would miss this entirely.
    expect(crossesIstDay("2026-08-21T17:00:00Z", "2026-08-21T19:00:00Z")).toBe(true);
  });

  it("is false across UTC midnight when both are the same IST day", () => {
    // The mirror of the case above: the UTC date changes, the IST date does not.
    expect(crossesIstDay("2026-08-21T23:00:00Z", "2026-08-22T02:00:00Z")).toBe(false);
  });
});

describe("istFull", () => {
  it("names the zone, so a copied timestamp is unambiguous", () => {
    const full = istFull("2026-08-22T11:01:00Z");
    expect(full).toContain("22 Aug 2026");
    expect(full).toContain("4:31 pm");
    expect(full.endsWith("IST")).toBe(true);
  });
});

describe("relativeAgo", () => {
  // Fixed `now` so the assertions don't drift with the wall clock.
  const now = new Date("2026-08-22T12:00:00Z");

  it("rounds ~90 seconds to 1 min ago", () => {
    // 89s, not a round 90 — Math.round(90 / 60) is 2 (round-half-up), so a literal 90s case
    // would assert the wrong bucket. 89s still exercises the same "just over a minute" rounding.
    expect(relativeAgo("2026-08-22T11:58:31Z", now)).toBe("1 min ago");
  });

  it("rounds 3 hours to 3 hours ago", () => {
    expect(relativeAgo("2026-08-22T09:00:00Z", now)).toBe("3 hours ago");
  });

  it("rounds 2 days to 2 days ago", () => {
    expect(relativeAgo("2026-08-20T12:00:00Z", now)).toBe("2 days ago");
  });
});
