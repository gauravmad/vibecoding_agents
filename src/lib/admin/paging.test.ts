import { describe, expect, it, vi } from "vitest";
import { walkUsersToPage } from "@/lib/admin/paging";
import type { AdminUser } from "@/lib/admin/api";
import type { Page } from "@/lib/chat/api";

const item = (id: string) => ({ id }) as AdminUser;
function fakeFetch(pagesByCursor: Record<string, Page<AdminUser>>) {
  return vi.fn(async (params: { cursor?: string }) => pagesByCursor[params.cursor ?? "first"]!);
}

describe("walkUsersToPage", () => {
  const pages = {
    first: { items: [item("1"), item("2")], nextCursor: "c2", total: 5 },
    c2: { items: [item("3"), item("4")], nextCursor: "c3", total: 5 },
    c3: { items: [item("5")], nextCursor: null, total: 5 },
  };

  it("returns the first page with one call and no cursor", async () => {
    const fetch = fakeFetch(pages);
    const r = await walkUsersToPage(fetch, {}, 1, 2);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]![0]).toEqual({ limit: 2 });
    expect(r).toEqual({ page: pages.first, pageNumber: 1, pages: 3 });
  });

  it("walks cursors to reach page 3", async () => {
    const fetch = fakeFetch(pages);
    const r = await walkUsersToPage(fetch, { q: "x" }, 3, 2);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(r.page.items.map((i) => i.id)).toEqual(["5"]);
    expect(r.pageNumber).toBe(3);
  });

  it("clamps an out-of-range page to the last one", async () => {
    const r = await walkUsersToPage(fakeFetch(pages), {}, 9, 2);
    expect(r.pageNumber).toBe(3);
  });

  it("forwards sort to every request once set", async () => {
    const fetch = fakeFetch(pages);
    await walkUsersToPage(fetch, { sort: "joined" }, 2, 2);
    expect(fetch.mock.calls[0]![0]).toEqual({ limit: 2, sort: "joined" });
    expect(fetch.mock.calls[1]![0]).toEqual({ limit: 2, sort: "joined", cursor: "c2" });
  });
});
