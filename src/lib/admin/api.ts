import "server-only";

import { callPaged, type Page } from "@/lib/chat/api";

/** Mirrors the backend's AdminUser component. */
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "USER" | "MANAGER" | "ADMIN";
  isActive: boolean;
  profileComplete: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  plans: number;
  planned: number;
  projects: number;
  lastStep: { stepId: string; state: string; at: string } | null;
};

export type AdminUserListParams = {
  q?: string;
  sort?: "lastActive" | "joined";
  limit?: number;
  cursor?: string;
};

export function listAdminUsers(params: AdminUserListParams = {}): Promise<Page<AdminUser>> {
  const search = new URLSearchParams({ limit: String(params.limit ?? 25) });
  if (params.cursor) search.set("cursor", params.cursor);
  if (params.q) search.set("q", params.q);
  if (params.sort) search.set("sort", params.sort);
  return callPaged<AdminUser>(`/admin/users?${search.toString()}`);
}

/*
 * `requestViewAsToken` lives in `lib/auth/view-as.ts`, not here, even though it hits an
 * `/admin/users/...` route — it calls `lib/api-call.ts` (the leaf) directly rather than going
 * through this module or `lib/chat/api.ts`. See `lib/auth/view-as.ts` for the request and why.
 */
