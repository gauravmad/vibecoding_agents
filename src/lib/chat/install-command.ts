import type { BuildPlan } from "@/lib/chat/api";

/**
 * Where the CLI should call.
 *
 * NEXT_PUBLIC because this string is rendered into a command in the browser. That is safe: it
 * is a public API host, not a secret - the credential is the install token beside it. The
 * server-only `API_BASE_URL` stays server-only and is unrelated.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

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

/**
 * The full command, ready to paste.
 *
 * `--token` when we have one, `--session` when we do not.
 *
 * The token is what lets the CLI fetch the plan and write plan.md; the session id can only be
 * recorded. They are not interchangeable and the difference is deliberate: an install token
 * expires in a day and grants read of one plan, while a session id is permanent and is the
 * primary key of the founder's conversation. A command gets pasted into terminals, chat
 * windows and screenshares, so the credential inside it should be the weak one.
 *
 * The session fallback stays because minting needs a round trip that can fail, and a command
 * that scaffolds without the plan beats no command at all.
 */
export function installCommand(
  plan: BuildPlan | null,
  sessionId: string,
  token?: string | null,
  options: { name?: string } = {},
): string {
  const tier = plan?.tier ?? 1;
  const credential = token ? `--token=${token}` : `--session=${sessionId}`;
  // Reinstalling names the directory after the project itself, not the plan title that
  // produced it — the two can have drifted (a rename, a plan revised since) and the founder
  // typing this into a terminal is standing in front of the project, not the plan.
  const dir = options.name ? projectSlug({ title: options.name }) : projectSlug(plan);

  /*
   * The API base travels IN the command.
   *
   * The CLI would otherwise have to carry a hardcoded host, which is wrong the moment the API
   * moves and stays wrong for everyone running an older version. The dashboard always knows
   * where its own backend is, so it states it - and the same command then works against
   * production, a staging deploy, or a laptop, with no environment variable to set.
   *
   * Only emitted when there is a token to use it with: without one the CLI never calls the API,
   * so the flag would be noise in an already long command.
   */
  const api =
    token && API_BASE ? ` --api=${API_BASE}` : "";

  return `npx mesa-ai-cto ${dir} --tier${tier} ${credential}${api}`;
}
