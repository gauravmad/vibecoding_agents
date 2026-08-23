import type { BuildPlan } from "@/lib/chat/api";
import { installCommand } from "@/lib/chat/install-command";

/**
 * The plan, handed to an AI coding agent.
 *
 * Short on purpose, and it was not always. The first version restated the whole brief — scope,
 * stack, the build list, the cut list, the milestone — which duplicated something the founder
 * is about to have on disk anyway: `init` writes `plan.md` at the project root from the plan
 * payload behind the session id. Pasting the same content into the chat box means an agent
 * reading two copies of the plan that drift apart the moment the plan is rewritten, and the
 * pasted one is the copy that goes stale.
 *
 * So this hands over a pointer, not a payload. The command carries the context; the prompt
 * carries only what the CLI cannot put in a file — how to behave, and the fact that the cut
 * list is a decision rather than an oversight.
 *
 * Telling the agent to run the command itself is deliberate and supported: the CLI is
 * non-interactive by default precisely so an agent can run `init` without a human at the
 * keyboard.
 *
 * Plain text, not markdown. It gets pasted into a chat box, where fences either render or are
 * read as content depending on the tool.
 */
export function agentPrompt(plan: BuildPlan, sessionId: string): string {
  const what = plan.title ? `my product, ${plan.title}` : "my product";

  return [
    `Build the first version of ${what}. I am not a developer, so explain anything you need from me in plain language.`,
    "",
    "Start by running this in an empty folder:",
    "",
    installCommand(plan, sessionId),
    "",
    "That scaffolds the stack and writes plan.md at the project root — the scope, the stack, what was deliberately cut, and the first milestone. Read plan.md before you write any code.",
    "",
    "Then show me a short plan in plain English and wait for me to agree. Build one thing at a time, end to end, and make it work before starting the next. Build only what plan.md asks for: anything listed as later was cut on purpose, so adding it back is a mistake rather than a bonus. If something in the build list looks like it is missing a dependency, ask me instead of adding features to compensate.",
  ].join("\n");
}
