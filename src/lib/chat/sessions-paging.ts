import type { ChatSession, Page, SessionListParams } from "@/lib/chat/api";

/**
 * Page numbers over a keyset API.
 *
 * The backend pages by cursor because that is correct under concurrent updates; the table wants
 * "1–20 of 47 · page 2 of 3" because that is what a founder can hold in their head. At tens of
 * sessions the honest bridge is to walk: page N costs N requests, each ~40ms, and the contract
 * stays one endpoint. Revisit if anyone ever has hundreds of sessions.
 */
export async function walkToPage(
  fetchPage: (params: SessionListParams) => Promise<Page<ChatSession>>,
  params: { q?: string; status?: SessionListParams["status"] },
  page: number,
  limit = 20,
): Promise<{ page: Page<ChatSession>; pageNumber: number; pages: number }> {
  const base: SessionListParams = { limit };
  if (params.q) base.q = params.q;
  if (params.status) base.status = params.status;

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
