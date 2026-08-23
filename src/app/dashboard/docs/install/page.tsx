import type { Metadata } from "next";
import Link from "next/link";

import { routes } from "@/lib/routes";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { CopyLine } from "@/components/playbook/copy-line";

export const metadata: Metadata = {
  title: "Installation guide",
};

/**
 * The installation guide.
 *
 * The one piece of documentation with no other home. Guides for modules ship into the
 * project itself, next to the code they describe — but this is read *before* there is a
 * project, so it can only live here.
 *
 * It mirrors what `mesa-ai-cto doctor` checks, in the same order and with the same
 * wording, so a founder reading the page and a founder running the tool are told the same
 * thing. When a check is added to the CLI, it is added here.
 */

/** Exactly the checks `doctor` marks `required: true`, in registry order. */
const REQUIRED = [
  {
    name: "Node.js 20 or newer",
    why: "Runs your application, and runs the installer itself.",
    macos: "brew install node@22",
    windows: "winget install --id OpenJS.NodeJS.LTS -e",
    linux: "Use your distribution's package manager, or nodejs.org",
  },
  {
    name: "npm",
    why: "Installs your project's dependencies. It arrives with Node — nothing separate to do.",
    macos: null,
    windows: null,
    linux: null,
  },
  {
    name: "git",
    why: "Tracks every change, and is how your code reaches GitHub later.",
    macos: "xcode-select --install",
    windows: "winget install --id Git.Git -e",
    linux: "Use your distribution's package manager, or git-scm.com",
  },
] as const;

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex gap-4">
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 font-mono text-[11px] font-medium text-primary">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h2 className="font-heading text-base font-semibold tracking-tight">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export default function InstallGuidePage() {
  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-muted-foreground uppercase">
            Documentation
          </p>
          <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight">
            Installing your project
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            One command turns your plan into a real codebase running on your
            machine. This is what it needs, what it does, and what to do if it
            stops.
          </p>
        </div>

        <Step n={1} title="Before you start">
          <p className="text-sm text-muted-foreground">
            Three things, and the installer checks all of them before it writes
            anything — so if you are not sure, skip ahead and let it tell you.
          </p>
          <ul className="flex flex-col gap-4">
            {REQUIRED.map((tool) => (
              <li
                key={tool.name}
                className="rounded-xl border bg-card/40 px-4 py-3.5"
              >
                <p className="text-sm font-medium">{tool.name}</p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {tool.why}
                </p>
                {tool.macos && (
                  <div className="mt-3 flex flex-col gap-2">
                    <CopyLine label="macOS" command={tool.macos} />
                    <CopyLine label="Windows" command={tool.windows ?? ""} />
                    <p className="text-[12px] text-muted-foreground">
                      <span className="font-mono text-[10.5px] tracking-wider uppercase">
                        Linux
                      </span>{" "}
                      {tool.linux}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Step>

        <Step n={2} title="Tell git who you are">
          <p className="text-sm text-muted-foreground">
            Every commit is signed with a name and an email. Unset, your first
            commit is attributed to nobody — and correcting it later means
            rewriting history, which is more painful than doing it now. Use your
            own details.
          </p>
          <div className="flex flex-col gap-2">
            <CopyLine command={'git config --global user.name "Your Name"'} />
            <CopyLine
              command={'git config --global user.email "you@example.com"'}
            />
          </div>
        </Step>

        <Step n={3} title="Check your machine">
          <p className="text-sm text-muted-foreground">
            This changes nothing. It looks at what you have and tells you what
            is missing, with the exact command to fix each one on your operating
            system.
          </p>
          <CopyLine command="npx mesa-ai-cto doctor" />
          <p className="text-sm text-muted-foreground">
            Anything under{" "}
            <span className="font-medium text-foreground">
              Fix this before you start
            </span>{" "}
            has to be resolved. Anything under{" "}
            <span className="font-medium text-foreground">Not needed yet</span>{" "}
            can wait — it is for deploying, which comes later.
          </p>
        </Step>

        <Step n={4} title="Run the install command">
          <p className="text-sm text-muted-foreground">
            Your plan carries its own command, complete with a token. Open the
            plan, press{" "}
            <span className="font-medium text-foreground">Install locally</span>
            , and copy it from there — it is specific to that project and
            expires after a day.
          </p>
          <CopyLine
            command="npx mesa-ai-cto your-project --tier1 --token=…"
            muted
          />
          <p className="text-sm text-muted-foreground">
            It checks your machine again, downloads the right codebase, writes
            your plan and its guides beside the code, and installs the
            dependencies.
          </p>
        </Step>

        <Step n={5} title="What you get">
          <pre className="overflow-x-auto rounded-xl border bg-card/40 p-4 font-mono text-[12.5px] leading-relaxed text-muted-foreground">
            {`your-project/
├── src/        the code
├── docs/       guides and checklists for what you are building
├── plan.md     what to build, and in what order
└── mesa.json`}
          </pre>
          <p className="text-sm text-muted-foreground">
            A Tier 2 project is the same shape twice — a{" "}
            <code className="font-mono">frontend/</code> and a{" "}
            <code className="font-mono">backend/</code>, each a complete project
            with its own <code className="font-mono">src/</code> and{" "}
            <code className="font-mono">docs/</code>.
          </p>
        </Step>

        <Step n={6} title="Start it">
          <CopyLine command="cd your-project && npm run dev" />
          <p className="text-sm text-muted-foreground">
            Then open{" "}
            <span className="font-mono text-foreground">localhost:3000</span>.
            That is the finish line for setup — everything after it is building
            the thing.
          </p>
        </Step>

        <Step n={7} title="When it goes wrong">
          <div className="flex flex-col gap-4 text-sm text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">
                &ldquo;installed but not working&rdquo;
              </span>{" "}
              — the tool is on your machine and failed to run. Usually a
              half-finished install; reinstalling it is the fix.
            </p>
            <p>
              <span className="font-medium text-foreground">
                A check marked &ldquo;?&rdquo;
              </span>{" "}
              — we could not tell, most often because a network call timed out.
              It is not a failure and it will not block you. Try again on a
              better connection.
            </p>
            <p>
              <span className="font-medium text-foreground">
                &ldquo;This link has expired&rdquo;
              </span>{" "}
              — install tokens last a day. Open your plan and press{" "}
              <span className="font-medium text-foreground">
                Install locally
              </span>{" "}
              again for a fresh one.
            </p>
            <p>
              <span className="font-medium text-foreground">
                The install stopped partway
              </span>{" "}
              — the files are still correct; only the dependency step failed.
              Run <code className="font-mono">npm install</code> inside the
              folder rather than starting over.
            </p>
          </div>
        </Step>

        <div className="rounded-xl border bg-card/40 px-5 py-4">
          <p className="text-sm font-medium">Ready?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your install command lives on the plan it belongs to.
          </p>
          <Link
            href={routes.plan}
            className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Go to MVP Plan
          </Link>
        </div>
      </div>
    </ScrollablePage>
  );
}
