import { describe, expect, it, vi } from "vitest";

// `server-only` throws outside a react-server condition; the module under test only imports it
// as a guard against client bundling, which is irrelevant here. Same pattern as api-base.test.ts.
vi.mock("server-only", () => ({}));
// `decideViewAs` is pure and touches neither of these, but the module also exports `readViewAs`/
// `startViewAs`, which pull in the real NextAuth config — too heavy (and unresolvable outside
// Next's own module resolution) to load in a plain node test environment. `@/lib/api-call`, the
// other runtime import, is a leaf with no such dependency and does not need mocking.
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));

import { decideViewAs } from "@/lib/auth/view-as";

const user = { id: "u1", name: "Asha", email: "asha@example.com", avatarUrl: null };
const value = (expiresAt: number) => JSON.stringify({ token: "t", expiresAt, user });
const now = 1_700_000_000_000;

describe("decideViewAs", () => {
  it("returns nothing when there is no cookie", () => {
    expect(decideViewAs({ cookieValue: undefined, now, role: "ADMIN" })).toBeNull();
  });

  it("returns nothing when the viewer is not an admin", () => {
    expect(decideViewAs({ cookieValue: value(now + 60_000), now, role: "USER" })).toBeNull();
  });

  it("returns nothing when the cookie is malformed", () => {
    expect(decideViewAs({ cookieValue: "not json", now, role: "ADMIN" })).toBeNull();
    expect(decideViewAs({ cookieValue: JSON.stringify({ token: "t" }), now, role: "ADMIN" })).toBeNull();
  });

  it("returns nothing once it has expired", () => {
    expect(decideViewAs({ cookieValue: value(now - 1), now, role: "ADMIN" })).toBeNull();
  });

  it("returns the token and the user while it is live", () => {
    expect(decideViewAs({ cookieValue: value(now + 60_000), now, role: "ADMIN" })).toEqual({
      token: "t",
      expiresAt: now + 60_000,
      user,
    });
  });
});
