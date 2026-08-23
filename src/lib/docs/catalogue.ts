import raw from "./catalogue.json";

/**
 * The module catalogue.
 *
 * `catalogue.json` is **generated**, not written — `scripts/build-catalogue.mjs` in the kit
 * repository lifts every field out of `kit.json` and the guides' own header blocks. Nothing
 * here is retyped, because a summary written twice is a summary that will eventually
 * describe two different things: what the dashboard promises and what the CLI installs.
 *
 * It is committed rather than fetched. The two repositories deploy separately, and a docs
 * page that goes blank because an API is down is worse than one that is a release behind.
 * Refresh it with `npm run build:catalogue` in the kit repo and copy the file across.
 */

export type ModuleEnvVar = {
  key: string;
  public: boolean;
  required: boolean;
  warning?: string;
};

/** One module as a given tier and stack actually builds it. */
export type ModuleVariant = {
  kit: string;
  tier: number;
  stack: string;
  stackLabel: string;
  /** Names the approach — "self-issued JWT", "Supabase Auth … RLS". What distinguishes
   *  this execution from the others in the same module. */
  approach: string;
  title: string;
  summary: string;
  time: string | null;
  verifiedAgainst: string | null;
  lastVerified: string | null;
  /** Installed by default for this kit, rather than added later. */
  core: boolean;
  requires: string[];
  dependencies: Record<string, string>;
  env: ModuleEnvVar[];
  writes: string[];
};

export type DocModule = {
  id: string;
  /** Short name, and what `add` accepts: "auth", "payments". */
  name: string;
  category: string;
  variants: ModuleVariant[];
};

export type Catalogue = {
  schema: number;
  categories: string[];
  modules: DocModule[];
};

export const catalogue = raw as Catalogue;

/** Categories in build order, each with its modules. Empty categories are dropped upstream. */
export function byCategory(): { category: string; modules: DocModule[] }[] {
  return catalogue.categories.map((category) => ({
    category,
    modules: catalogue.modules.filter((m) => m.category === category),
  }));
}

export function findModule(name: string): DocModule | undefined {
  // By short name first — that is what the URL and the `add` command both use — then by
  // full id, so a link built from a manifest still resolves.
  return (
    catalogue.modules.find((m) => m.name === name) ??
    catalogue.modules.find((m) => m.id === name)
  );
}

/**
 * How a module's name should be written.
 *
 * CSS `capitalize` turns "ui" into "Ui" and "ai" into "Ai", which reads as a typo in a
 * product whose own name is an acronym. Only the exceptions are listed; everything else
 * capitalises correctly on its own.
 */
const DISPLAY_NAMES: Record<string, string> = {
  ui: "UI",
  ai: "AI",
  api: "API",
};

export function displayName(module: DocModule): string {
  return DISPLAY_NAMES[module.name] ?? module.name;
}

/** The command that pulls this guide into a founder's project. */
export function addCommand(module: DocModule): string {
  return `npx mesa-ai-cto add ${module.name}`;
}
