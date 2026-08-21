import type { BuildPlan } from "@/lib/chat/api";

/**
 * The one command a founder leaves with.
 *
 * Built in one place so the plan card and the floating action button cannot drift — two copies
 * of a command that has to be typed exactly is a support ticket waiting to happen.
 */

/**
 * A directory name from the plan's title.
 *
 * The command takes a project name, and a founder should not have to invent one at the moment
 * they are finally ready to build. Their own business name, slugified, is both the obvious
 * choice and the one they will recognise in their terminal a week later.
 *
 * Everything non-alphanumeric collapses to a single dash, because that is what survives being
 * a directory name on every platform and an npm argument without quoting.
 */
export function projectSlug(plan: BuildPlan | null, fallback = "my-app"): string {
  const source = plan?.title?.trim();
  if (!source) return fallback;

  const slug = source
    .toLowerCase()
    .normalize("NFKD")
    // Strip accents, which are legal in a directory name but awkward to type.
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    // Long enough to be recognisable, short enough to live in a shell prompt.
    .slice(0, 40)
    .replace(/-+$/, "");

  return slug.length > 0 ? slug : fallback;
}

/** The full command, ready to paste. */
export function installCommand(plan: BuildPlan | null, sessionId: string): string {
  const tier = plan?.tier ?? 1;
  return `npx mesa-ai-cto ${projectSlug(plan)} --tier${tier} --session=${sessionId}`;
}
