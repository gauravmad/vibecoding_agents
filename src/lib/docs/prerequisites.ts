import type { PerOs } from "@/lib/docs/os";

/**
 * What has to be on the machine before anything else works.
 *
 * These mirror the checks `mesa-ai-cto doctor` marks `required: true`, in registry order and
 * with the same install commands — see `checks/node.ts` and `checks/git.ts` in the CLI. A
 * founder reading this page and a founder running the tool must be told the same thing; when
 * a required check is added there, it is added here.
 *
 * Each entry carries a `verify` command and the answer it should print. That pairing is the
 * point: "install Node" is not actionable feedback to someone who cannot tell whether it
 * worked, and "command not found" is the error they will actually hit.
 */
export type Prerequisite = {
  id: string;
  name: string;
  /** One sentence. What it is FOR, not what it is. */
  why: string;
  /**
   * The route for someone who has never opened a terminal: a download page with an
   * installer you double-click. Offered first, because it is the one that cannot fail on a
   * missing package manager.
   */
  download?: { label: string; href: string };
  /**
   * The one-line install, per OS. `null` where there is nothing to run — npm arrives with
   * Node, and telling someone to install it separately sends them looking for a thing that
   * is already there.
   *
   * macOS assumes Homebrew, which is exactly why `download` leads.
   */
  install: PerOs<string | null>;
  /** Proof. Always safe to run twice. */
  verify: string;
  /** What a working install prints, in the reader's words rather than a regex. */
  expect: string;
  /** One line, because a guide cannot be authoritative across every distribution. */
  linux: string;
};

export const PREREQUISITES: readonly Prerequisite[] = [
  {
    id: "node",
    name: "Node.js 20 or newer",
    why: "Runs your application, and runs the installer itself.",
    download: { label: "Download from nodejs.org", href: "https://nodejs.org/en/download" },
    install: {
      macos: "brew install node@22",
      windows: "winget install --id OpenJS.NodeJS.LTS -e",
    },
    verify: "node --version",
    expect: "A version starting v20, v22 or higher. Lower than v20 means it needs updating.",
    linux: "Use your distribution's package manager, or nodejs.org.",
  },
  {
    id: "npm",
    name: "npm",
    why: "Installs your project's dependencies. It arrives with Node — nothing separate to do.",
    install: { macos: null, windows: null },
    verify: "npm --version",
    expect: "Any version number. If this says 'command not found', reinstall Node.",
    linux: "Arrives with Node.",
  },
  {
    id: "git",
    name: "git",
    why: "Tracks every change, and is how your code reaches GitHub later.",
    download: { label: "Download from git-scm.com", href: "https://git-scm.com/downloads" },
    install: {
      macos: "xcode-select --install",
      windows: "winget install --id Git.Git -e",
    },
    verify: "git --version",
    expect: "Any version number, such as git version 2.43.0.",
    linux: "Use your distribution's package manager, or git-scm.com.",
  },
] as const;

/**
 * Signing your commits with a name.
 *
 * Its own step rather than a fourth prerequisite: it is configuration rather than software,
 * `doctor` reports it separately, and unlike the three above it cannot be satisfied by a
 * command the reader copies unchanged — the whole point is that they substitute their own
 * details. A copy button on a line containing "Your Name" invites exactly the wrong move,
 * so these render as a template.
 */
export const GIT_IDENTITY = [
  { key: "user.name", template: 'git config --global user.name "Your Name"' },
  { key: "user.email", template: 'git config --global user.email "you@example.com"' },
] as const;
