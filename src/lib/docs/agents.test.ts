import { describe, expect, it } from "vitest";

import { CODING_AGENTS, type AgentStep } from "@/lib/docs/agents";
import { PREREQUISITES } from "@/lib/docs/prerequisites";
import { OPERATING_SYSTEMS } from "@/lib/docs/os";
import { INSTALL_STEPS, isInstallStep, toInstallStep } from "@/lib/docs/steps";

/**
 * These catalogues are prose, and prose does not usually get tests. What is worth testing
 * is the SHAPE, because the rendering hides a missing half.
 *
 * Both OS variants of every command are in the DOM at all times and CSS hides one. So an
 * entry with a macOS command and no Windows command does not render as an error, or a
 * gap, or anything at all — a Windows reader sees the step's heading with nothing under
 * it, and the person who wrote it was on a Mac and saw a correct page. That is the failure
 * these tests exist to catch.
 */

describe("coding agents", () => {
  it("has a unique id per agent", () => {
    const ids = CODING_AGENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(CODING_AGENTS.map((a) => [a.name, a] as const))(
    "%s gives every step both operating systems",
    (_name, agent) => {
      /* Widened on purpose. `CODING_AGENTS` is `as const`, so each step is its own literal
         type and the optional fields simply do not exist on the ones that omit them —
         which would make every check below a compile error rather than a test. */
      const steps: readonly AgentStep[] = agent.steps;

      for (const step of steps) {
        if (step.command && typeof step.command !== "string") {
          // At least one OS must have something, and whichever has a command must not be
          // the only one that does — a per-OS command with a null half is the bug.
          for (const os of OPERATING_SYSTEMS) {
            expect(step.command[os], `${agent.id}/${step.title}/${os}`).toBeTruthy();
          }
        }

        if (step.shortcut) {
          for (const os of OPERATING_SYSTEMS) {
            expect(step.shortcut[os], `${agent.id}/${step.title}/${os}`).toBeTruthy();
          }
        }

        // A step with no command, no link and no body is a heading over empty space.
        expect(
          Boolean(step.body || step.command || step.link || step.shortcut),
          `${agent.id}/${step.title} has nothing under it`,
        ).toBe(true);
      }
    },
  );

  it.each(CODING_AGENTS.map((a) => [a.name, a] as const))(
    "%s ends at the prompt, having first made a folder",
    (_name, agent) => {
      const titles = agent.steps.map((s) => s.title.toLowerCase());

      // The whole point of the tab: every flow reaches the Build this prompt, and reaches
      // it from inside an empty folder. An agent documented only as far as "installed" is
      // the dead end this page was written to close.
      expect(titles.at(-1)).toContain("paste the prompt");
      expect(titles.some((t) => t.includes("folder"))).toBe(true);
    },
  );

  it("links to each vendor's own docs over https", () => {
    for (const agent of CODING_AGENTS) {
      expect(agent.docs, agent.id).toMatch(/^https:\/\//);
    }
  });
});

describe("prerequisites", () => {
  it("gives every tool a way to check it worked", () => {
    for (const tool of PREREQUISITES) {
      expect(tool.verify, tool.id).toBeTruthy();
      expect(tool.expect, tool.id).toBeTruthy();
    }
  });

  it("either has an install command for both systems or neither", () => {
    for (const tool of PREREQUISITES) {
      const present = OPERATING_SYSTEMS.filter((os) => tool.install[os] !== null);
      expect(present.length === 0 || present.length === OPERATING_SYSTEMS.length, tool.id).toBe(
        true,
      );
    }
  });
});

describe("install steps", () => {
  it("accepts its own values and rejects anything else", () => {
    for (const step of INSTALL_STEPS) expect(isInstallStep(step)).toBe(true);
    expect(isInstallStep("agents")).toBe(false);
    expect(isInstallStep(undefined)).toBe(false);
  });

  it("falls back to the first tab rather than throwing on a stale link", () => {
    expect(toInstallStep("nonsense")).toBe("machine");
    expect(toInstallStep(undefined)).toBe("machine");
    expect(toInstallStep("agent")).toBe("agent");
  });
});
