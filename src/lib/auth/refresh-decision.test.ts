import { describe, expect, it } from "vitest";

import {
  REFRESH_SKEW_MS,
  refreshDecision,
} from "@/lib/auth/refresh-decision";

const NOW = 1_700_000_000_000;
const live = { accessTokenExpiresAt: NOW + 10 * 60_000, refreshToken: "r1" };

describe("refreshDecision", () => {
  it("leaves a token alone while it is comfortably live", () => {
    expect(refreshDecision(live, NOW)).toBe("keep");
  });

  it("refreshes once the token enters the skew window", () => {
    const nearlyDue = { ...live, accessTokenExpiresAt: NOW + REFRESH_SKEW_MS - 1 };
    expect(refreshDecision(nearlyDue, NOW)).toBe("refresh");
  });

  it("refreshes an already-expired token", () => {
    expect(
      refreshDecision({ ...live, accessTokenExpiresAt: NOW - 1 }, NOW),
    ).toBe("refresh");
  });

  /*
   * The regression this module exists for.
   *
   * The old callback kept the refresh token and the stale expiry on failure, so every later
   * request re-presented a token the backend had already rotated. That is indistinguishable
   * from a replay attack, and the backend revoked the entire token family for it.
   */
  it("never refreshes again once the chain has broken, even though the token still looks refreshable", () => {
    const broken = { ...live, accessTokenExpiresAt: NOW - 1, error: "RefreshFailed" as const };
    expect(refreshDecision(broken, NOW)).toBe("expired");
  });

  it("stays terminal even when the access token looks live again", () => {
    // Belt and braces: a clock jump or a stale cookie must not reopen the refresh path.
    const broken = { ...live, error: "RefreshFailed" as const };
    expect(refreshDecision(broken, NOW)).toBe("expired");
  });

  /*
   * A Google sign-in the backend refused never produced tokens at all, so there is nothing to
   * refresh. Before the check was widened to "any error", only "RefreshFailed" was terminal and
   * this token fell through to the refresh path carrying an empty refresh token.
   */
  it("is terminal for a sign-in that never succeeded, not only a refresh that stopped working", () => {
    expect(
      refreshDecision({ accessTokenExpiresAt: NOW - 1, error: "GoogleSignInFailed" }, NOW),
    ).toBe("expired");
  });

  it("is terminal when a refresh is due but there is no refresh token", () => {
    expect(
      refreshDecision({ accessTokenExpiresAt: NOW - 1 }, NOW),
    ).toBe("expired");
  });

  it("keeps a token that has never been through sign-in", () => {
    expect(refreshDecision({}, NOW)).toBe("keep");
  });
});
