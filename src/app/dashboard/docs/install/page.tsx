import type { Metadata } from "next";

import { toInstallStep } from "@/lib/docs/steps";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { InstallGuide } from "@/components/docs/install-guide";
import { OsScript } from "@/components/docs/os-switch";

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
 * Everything below the metadata is in `install-guide.tsx`: the page is a shell because the
 * guide is a tabbed, OS-switched, stateful thing and this file's only server-side job is
 * the title and narrowing `?step=`.
 *
 * Two contracts the content has to keep, both documented where the content lives:
 *   - `lib/docs/prerequisites.ts` mirrors the checks `mesa-ai-cto doctor` marks required,
 *     in the same order and with the same commands.
 *   - `lib/docs/agents.ts` is transcribed from each vendor's own documentation, and is the
 *     only place an install command for a third-party agent is written down.
 */
export default async function InstallGuidePage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const { step } = await searchParams;

  return (
    <>
      {/* Before the guide, deliberately: it writes the reader's OS onto <html> while the
          document is still parsing, so the first painted frame already shows the right
          half of every command. See the `.os-macos` rules in globals.css. */}
      <OsScript />
      <ScrollablePage>
        <InstallGuide defaultStep={toInstallStep(step)} />
      </ScrollablePage>
    </>
  );
}
