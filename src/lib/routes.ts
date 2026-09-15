/**
 * Every workspace path, in one place.
 *
 * Written when the sessions surface moved from `/dashboard/chat` to `/dashboard/plan`, which
 * turned out to be referenced in eight files across components, server actions and a
 * `history.replaceState` call. Renaming a route should be one edit, not a grep.
 *
 * The names describe the surface a founder sees, not the data behind it: the sidebar says
 * "MVP Plan" because that is what they came here to get, and the route agrees with the label.
 */

export const routes = {
  /** Analytics and activity. The front door, not the workspace. */
  dashboard: "/dashboard",

  /** The advisor conversation and the plan it produces. */
  plan: "/dashboard/plan",
  planSession: (id: string) => `/dashboard/plan/${id}`,
  planDocument: (id: string) => `/dashboard/plan/${id}/document`,

  /** Installed projects — what exists on disk, and later on the internet. */
  projects: "/dashboard/projects",
  project: (id: string) => `/dashboard/projects/${id}`,

  /** Installation guide, and later the module guides. */
  docs: "/dashboard/docs",
  docsInstall: "/dashboard/docs/install",

  settings: "/dashboard/settings",
} as const;

/**
 * The old sessions paths, kept only so the redirects in `next.config.ts` have one definition
 * to point at. Nothing new should link here.
 */
export const legacyRoutes = {
  chat: "/dashboard/chat",
  chatSession: (id: string) => `/dashboard/chat/${id}`,
} as const;
