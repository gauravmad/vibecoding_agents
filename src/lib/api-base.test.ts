import { beforeEach, describe, expect, it, vi } from "vitest";

// `server-only` throws outside a react-server condition; the module under test only imports it
// as a guard against client bundling, which is irrelevant here.
vi.mock("server-only", () => ({}));

const load = async () => {
  vi.resetModules();
  return (await import("@/lib/api-base")).apiBaseUrl();
};

describe("apiBaseUrl", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("passes an https base through untouched", async () => {
    vi.stubEnv("API_BASE_URL", "https://api.example.com/api/v1");
    expect(await load()).toBe("https://api.example.com/api/v1");
  });

  it("trims a trailing slash", async () => {
    vi.stubEnv("API_BASE_URL", "https://api.example.com/api/v1/");
    expect(await load()).toBe("https://api.example.com/api/v1");
  });

  /*
   * The production outage this guard exists for: one missing "s" meant the backend answered
   * every request — sign-in included — with 403 HTTPS_REQUIRED, reported to users as an
   * expired session.
   */
  it("upgrades an http base for a real host, because the API refuses plaintext outright", async () => {
    vi.stubEnv("API_BASE_URL", "http://ai-cto-backend.example.com/api/v1");
    expect(await load()).toBe("https://ai-cto-backend.example.com/api/v1");
  });

  it("says so loudly rather than fixing it silently", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("API_BASE_URL", "http://ai-cto-backend.example.com/api/v1");
    await load();
    expect(spy).toHaveBeenCalled();
  });

  it("leaves a local http base alone — dev backends are plaintext on purpose", async () => {
    vi.stubEnv("API_BASE_URL", "http://localhost:4002/api/v1");
    expect(await load()).toBe("http://localhost:4002/api/v1");
  });

  it("leaves 127.0.0.1 alone too", async () => {
    vi.stubEnv("API_BASE_URL", "http://127.0.0.1:4000/api/v1");
    expect(await load()).toBe("http://127.0.0.1:4000/api/v1");
  });
});
