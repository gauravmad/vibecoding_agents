import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { ApiError } from "@/lib/auth/api";
import { readViewAs } from "@/lib/auth/view-as";
import { listAdminUsers } from "@/lib/admin/api";
import { walkUsersToPage } from "@/lib/admin/paging";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { UsersFilters } from "@/components/admin/users-filters";
import { UsersTable } from "@/components/admin/users-table";

export const metadata: Metadata = { title: "Users" };

/**
 * The admin user index: everyone with an account, and the way into their dashboard read-only.
 *
 * Gated here as well as by hiding the nav link — a link you cannot see is not a permission, and
 * the URL is guessable. The nav filters on the client's `useSession()`, which is convenience,
 * not enforcement; this `notFound()` reads the real server session and is the enforcement.
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; page?: string }>;
}) {
  const session = await auth();
  const viewAs = await readViewAs();
  // Excludes a viewing admin too: this page is the admin's own surface, and while viewing,
  // every read here would go out with the viewed user's read-only token — which the admin
  // router refuses, half-rendering the page under a raw backend error instead of a clean 404.
  if (session?.user?.role !== "ADMIN" || viewAs) notFound();

  const { q, sort, page } = await searchParams;
  const sortKey = sort === "joined" ? "joined" : "lastActive";
  const pageNumber = Number(page) || 1;

  let result: Awaited<ReturnType<typeof walkUsersToPage>> | null = null;
  let failure: string | null = null;
  try {
    result = await walkUsersToPage(listAdminUsers, { q, sort: sortKey }, pageNumber);
  } catch (error) {
    failure = error instanceof ApiError ? error.message : "Could not load the users. Please try again.";
  }

  return (
    <ScrollablePage>
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">Users</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Everyone with an account, and what they have built so far.
            </p>
          </div>
        </div>

        <UsersFilters q={q} sort={sortKey} />

        {failure ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px] text-destructive"
          >
            {failure}
          </p>
        ) : (
          result && (
            <UsersTable
              page={result.page}
              pageNumber={result.pageNumber}
              pages={result.pages}
              q={q}
              sort={sortKey}
              currentUserId={session.user.id}
            />
          )
        )}
      </div>
    </ScrollablePage>
  );
}
