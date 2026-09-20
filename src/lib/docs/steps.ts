/**
 * The three tabs of the installation guide, as a type.
 *
 * Its own module because both the server page (narrowing `?step=`) and the client shell
 * (writing it back with `replaceState`) need it, and a client component cannot be the
 * source of a value a server component imports without dragging the whole tree across the
 * boundary.
 *
 * The values are in the URL, so renaming one breaks links people have already sent each
 * other — including the one the Build this panel points at. Treat them as fixed.
 */
export const INSTALL_STEPS = ["machine", "agent", "project"] as const;

export type InstallStep = (typeof INSTALL_STEPS)[number];

export function isInstallStep(value: unknown): value is InstallStep {
  return INSTALL_STEPS.includes(value as InstallStep);
}

/** An unknown or absent `?step=` opens at the beginning rather than erroring. */
export function toInstallStep(value: unknown): InstallStep {
  return isInstallStep(value) ? value : "machine";
}
