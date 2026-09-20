/**
 * The two operating systems the installation guide gives commands for.
 *
 * Linux is deliberately absent from this type rather than a third member. Every Linux
 * distribution answers "how do I install node" differently, and a guide that picks one
 * misleads the rest — so Linux is a sentence of prose per tool ("use your distribution's
 * package manager") rather than a column that pretends to be authoritative.
 *
 * The audience here is a founder who has not installed a compiler before. Someone running
 * Arch does not need this page.
 */
export const OPERATING_SYSTEMS = ["macos", "windows"] as const;

export type OperatingSystem = (typeof OPERATING_SYSTEMS)[number];

/** Both forms of a thing that differs per OS. Never partial — see `Prerequisite.install`. */
export type PerOs<T> = Readonly<Record<OperatingSystem, T>>;

export const OS_LABEL: PerOs<string> = {
  macos: "macOS",
  windows: "Windows",
};

/**
 * Which OS a first-time visitor is shown, before they have chosen.
 *
 * `navigator.userAgentData.platform` where it exists, falling back to the platform string.
 * A guess, and it only has to be better than always showing macOS — the switch is visible
 * and one click wide, so being wrong costs a click rather than a failed install.
 */
export function guessOperatingSystem(): OperatingSystem {
  if (typeof navigator === "undefined") return "macos";

  const hint = (
    navigator as Navigator & { userAgentData?: { platform?: string } }
  ).userAgentData?.platform;

  const platform = hint || navigator.platform || navigator.userAgent || "";
  return /win/i.test(platform) ? "windows" : "macos";
}

export function isOperatingSystem(value: unknown): value is OperatingSystem {
  return OPERATING_SYSTEMS.includes(value as OperatingSystem);
}

/** Where the reader's choice is remembered. Also read by the inline script in os-switch.tsx. */
export const OS_STORAGE_KEY = "mesa.docs.os";
