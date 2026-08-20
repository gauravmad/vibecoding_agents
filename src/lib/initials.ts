/**
 * Two initials from a full name, so a fallback avatar reads as a person, not a placeholder.
 *
 * Shared because three separate avatars now need it — the topbar menu, the sidebar footer and
 * the settings uploader — and three copies would be three chances for the same user to be
 * "GM" in one corner of the screen and "G" in another.
 */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}
