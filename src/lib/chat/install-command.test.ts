import { describe, expect, it } from "vitest";

import { installCommand, projectSlug } from "@/lib/chat/install-command";
import type { BuildPlan } from "@/lib/chat/api";

/**
 * The command a founder copies and runs.
 *
 * It is typed into a terminal verbatim, so anything that makes it unpasteable — a space in the
 * project name, a stray quote, an empty argument — is a failure the founder meets at the exact
 * moment they were finally ready to build.
 */

const plan = (over: Partial<BuildPlan> = {}): BuildPlan => ({ title: "Home tutoring marketplace", tier: 1, ...over });

describe("projectSlug", () => {
  it("turns the business name into a directory name", () => {
    expect(projectSlug(plan())).toBe("home-tutoring-marketplace");
  });

  it("collapses punctuation and runs of separators into single dashes", () => {
    expect(projectSlug(plan({ title: "Ravi's Tutors — Bangalore!! (v2)" }))).toBe("ravi-s-tutors-bangalore-v2");
  });

  it("strips accents rather than emitting characters that are awkward to type", () => {
    expect(projectSlug(plan({ title: "Café Menu Builder" }))).toBe("cafe-menu-builder");
  });

  it("never begins or ends with a dash", () => {
    const slug = projectSlug(plan({ title: "  ...Tutors...  " }));
    expect(slug.startsWith("-")).toBe(false);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug).toBe("tutors");
  });

  it("falls back when the plan has no usable title", () => {
    expect(projectSlug(null)).toBe("my-app");
    expect(projectSlug(plan({ title: "" }))).toBe("my-app");
    expect(projectSlug(plan({ title: "   " }))).toBe("my-app");
    // A title of pure punctuation slugifies to nothing, which must not become an empty argument.
    expect(projectSlug(plan({ title: "!!!" }))).toBe("my-app");
  });

  it("keeps the name short enough to live in a shell prompt", () => {
    const slug = projectSlug(plan({ title: "A marketplace connecting parents with verified home tutors across all of Bangalore" }));
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("installCommand", () => {
  it("is a single pasteable line with no spaces inside any argument", () => {
    const command = installCommand(plan(), "e115a00a-1d69-43ba-bd21-63c29db47162");
    expect(command).toBe("npx mesa-ai-cto home-tutoring-marketplace --tier1 --session=e115a00a-1d69-43ba-bd21-63c29db47162");
    expect(command.split(/\s+/)).toHaveLength(5);
    expect(command).not.toContain("  ");
    expect(command).not.toMatch(/["'`]/);
  });

  it("carries the plan's own tier", () => {
    expect(installCommand(plan({ tier: 2 }), "abc")).toContain("--tier2");
  });

  it("still produces a runnable command when the plan is missing", () => {
    expect(installCommand(null, "abc")).toBe("npx mesa-ai-cto my-app --tier1 --session=abc");
  });

  it("uses the project's own name when reinstalling", () => {
    expect(installCommand({ title: "Tutor marketplace", tier: 1 }, "sid", "tok", { name: "acme" })).toMatch(/^npx mesa-ai-cto acme --tier1 --token=tok/);
  });

  it("slugifies a project name that is not shell-safe", () => {
    expect(installCommand(null, "sid", null, { name: "My App!" })).toMatch(/^npx mesa-ai-cto my-app --tier1 --session=sid$/);
  });
});
