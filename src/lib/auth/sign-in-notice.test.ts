import { describe, expect, it } from "vitest";

import { signInNotice } from "@/lib/auth/sign-in-notice";

describe("signInNotice", () => {
  it("says nothing when the dialog was opened deliberately", () => {
    expect(signInNotice(null)).toBeNull();
  });

  /*
   * The bug this module was written for. A Google sign-in refused by the backend arrived as
   * `reason=expired` and told the user their session had expired — seconds after they had
   * signed in, having never had a session at all.
   */
  it("describes a refused sign-in as a refusal, not as an expiry", () => {
    const notice = signInNotice("refused", "RATE_LIMITED");
    expect(notice?.tone).toBe("error");
    expect(notice?.message).toMatch(/too many sign-in attempts/i);
    expect(notice?.message).not.toMatch(/expired|session ended/i);
  });

  it("names the backend's code when it has no wording of its own, so it can be reported", () => {
    expect(signInNotice("refused", "SOMETHING_NEW")?.message).toContain("SOMETHING_NEW");
  });

  it("still explains a refusal that arrived without a code", () => {
    const notice = signInNotice("refused", null);
    expect(notice?.message).toMatch(/refused/i);
    // No empty parentheses where the code would have gone.
    expect(notice?.message).not.toContain("()");
  });

  it("treats a genuinely expired session as information, not failure", () => {
    const notice = signInNotice("expired");
    expect(notice?.tone).toBe("info");
    expect(notice?.message).toMatch(/session ended/i);
  });

  it("falls back to NextAuth's own error when our proxy set no reason", () => {
    expect(signInNotice(null, null, "Configuration")?.tone).toBe("error");
  });

  it("prefers our reason over NextAuth's coarse error when both are present", () => {
    expect(signInNotice("expired", null, "Configuration")?.tone).toBe("info");
  });
});
