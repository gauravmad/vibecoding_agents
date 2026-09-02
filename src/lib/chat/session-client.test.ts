import { describe, expect, it } from "vitest";
import { parseResult } from "@/lib/chat/session-client";

function res(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { "content-type": "application/json" },
  });
}

describe("parseResult", () => {
  it("returns data on a JSON 200", async () => {
    expect(await parseResult<{ id: string }>(res(200, { id: "a" }))).toEqual({ ok: true, data: { id: "a" } });
  });
  it("treats 204 as ok with undefined data", async () => {
    expect(await parseResult(res(204, undefined))).toEqual({ ok: true, data: undefined });
  });
  it("surfaces the envelope message on failure", async () => {
    expect(await parseResult(res(404, { error: { code: "NOT_FOUND", message: "Session not found" } }))).toEqual({
      ok: false,
      message: "Session not found",
    });
  });
  it("falls back to a generic message when the body is not JSON", async () => {
    const r = await parseResult(new Response("boom", { status: 502 }));
    expect(r).toEqual({ ok: false, message: "Something went wrong. Please try again." });
  });
});
