import {
  BookOpenIcon,
  FolderGitIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

import { routes } from "@/lib/routes";

/**
 * The workspace navigation, in one place.
 *
 * The sidebar and the command palette both render from this — to add a link you edit this
 * file, never a component. That is the whole reason it exists: the two used to agree only
 * because someone remembered to change both.
 *
 * Labels name the surface a founder sees, not the data behind it — "MVP Plan", not
 * "Sessions" — because the label is the promise, and a founder arrives wanting a plan, not
 * wanting to manage conversations.
 */

export type NavItem = {
  href: string;
  title: string;
  icon: LucideIcon;
  /**
   * The founder's position in the workflow, shown as a numbered badge.
   *
   * Only on WORKFLOW items, and deliberately not on the others: a step number is a claim
   * about order, and Dashboard and Documentation are readable at any point. Nothing enforces
   * the sequence — a founder may open Projects first — so the badge reads as "this is step
   * two of the thing you came to do", not as a lock.
   */
  step?: number;
  /** Only admins see it. Filtered in primary-nav and the command palette. */
  adminOnly?: true;
};

export type NavSection = { title: string; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Overview",
    items: [
      {
        href: routes.dashboard,
        title: "Dashboard",
        icon: LayoutDashboardIcon,
      },
    ],
  },
  {
    title: "Workflow",
    items: [
      {
        href: routes.plan,
        title: "MVP Plan",
        icon: MessageSquareIcon,
        step: 1,
      },
      {
        href: routes.projects,
        title: "Projects",
        icon: FolderGitIcon,
        step: 2,
      },
    ],
  },
  {
    title: "Library",
    items: [
      { href: routes.docs, title: "Documentation", icon: BookOpenIcon },
    ],
  },
  {
    title: "Admin",
    items: [{ href: routes.adminUsers, title: "Users", icon: UsersIcon, adminOnly: true }],
  },
];

/**
 * The same items, flattened.
 *
 * The command palette lists every destination without the grouping, and derives it from the
 * sections rather than keeping its own copy — a second list is a list that drifts.
 */
export const NAV: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

/**
 * `/dashboard` is a prefix of every other route, so a plain `startsWith` would light up the
 * whole nav at once. It alone matches exactly; the rest own their subtrees, which is what
 * keeps "MVP Plan" highlighted while reading one session.
 */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  return item.href === routes.dashboard
    ? pathname === item.href
    : pathname.startsWith(item.href);
}

export type Crumb = { label: string; href?: string };

/**
 * The breadcrumb trail for a path: Dashboard › <section> › <page>.
 *
 * Derived from NAV_SECTIONS rather than kept as its own map, so a nav entry and its trail
 * cannot disagree — the pairing that goes stale first is the one maintained in two files.
 *
 * Only the first crumb links. The section is a grouping, not a destination — there is no
 * page at "Workflow" — and the last crumb is where you already are.
 */
export function crumbsFor(pathname: string, leaf?: string): Crumb[] {
  const root: Crumb = { label: "Dashboard", href: routes.dashboard };
  if (pathname === routes.dashboard) {
    return [root, { label: "Overview" }, { label: "Dashboard" }];
  }

  for (const section of NAV_SECTIONS) {
    // Longest href first, so /dashboard/docs/install resolves to Documentation rather than
    // stopping at whichever shorter prefix happens to be declared earlier.
    const item = [...section.items]
      .sort((a, b) => b.href.length - a.href.length)
      .find((i) => i.href !== routes.dashboard && pathname.startsWith(i.href));
    if (!item) continue;
    const trail: Crumb[] = [root, { label: section.title }, { label: item.title, href: item.href }];
    // A leaf (a session title, a project name) makes the item above it a link back to its list.
    return leaf ? [...trail, { label: leaf }] : trail.map((c, i, a) => (i === a.length - 1 ? { label: c.label } : c));
  }

  return [root];
}
