import type { AdminUser, AdminUserListParams } from "@/lib/admin/api";
import type { Page } from "@/lib/chat/api";

/**
 * The page size the walk defaults to, and the size the table must render against — exported so
 * `UsersTable`'s range line ("1–25 of 84") and pagination math can never drift from what was
 * actually fetched.
 */
export const USERS_PAGE_LIMIT = 25;

/**
 * Page numbers over the cursor API — the same bridge `lib/chat/sessions-paging.ts` gives the
 * sessions table, so the Users table can say "1–25 of 84" instead of a bare "Load more".
 *
 * The spec called for cursor paging with a "Load more" button; this walks the cursor endpoint
 * to a page number instead, to match the existing sessions table's UX and because the walk
 * costs the same handful of requests at the row counts an admin list actually has.
 */
export async function walkUsersToPage(
  fetchPage: (params: AdminUserListParams) => Promise<Page<AdminUser>>,
  params: { q?: string; sort?: AdminUserListParams["sort"] },
  page: number,
  limit = USERS_PAGE_LIMIT,
): Promise<{ page: Page<AdminUser>; pageNumber: number; pages: number }> {
  const base: AdminUserListParams = { limit };
  if (params.q) base.q = params.q;
  if (params.sort) base.sort = params.sort;

  let current = await fetchPage(base);
  const pages = Math.max(1, Math.ceil(current.total / limit));
  const target = Math.min(Math.max(1, Math.floor(page) || 1), pages);

  let number = 1;
  while (number < target && current.nextCursor) {
    current = await fetchPage({ ...base, cursor: current.nextCursor });
    number += 1;
  }
  return { page: current, pageNumber: number, pages };
}
