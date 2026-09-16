/**
 * Time, always in IST.
 *
 * Pinned to Asia/Kolkata rather than the viewer's zone, and pinned deliberately. The founder,
 * the team and the backend all sit in one country, so a timestamp is only useful if everyone
 * reading it means the same clock — a reply "sent at 4:31" has to mean the same 4:31 in a
 * screenshot pasted into Slack as it did on screen.
 *
 * Pinning is also what makes these safe to render on the server. Next renders the transcript
 * during SSR and again on hydration; a formatter that falls back to the runtime's own zone
 * produces one string in the container (UTC) and another in the browser (IST), and React tears
 * the tree down over the mismatch. Locale is pinned for the same reason.
 *
 * IST has never observed daylight saving, so the offset is a flat UTC+05:30 and the named zone
 * and the fixed offset agree year-round. The named zone is still the right thing to pass: it
 * documents the intent, and it does not silently become wrong if that ever changes.
 */

const IST = "Asia/Kolkata";
const LOCALE = "en-IN";

/**
 * Formatters are constructed once. `Intl.DateTimeFormat` is expensive enough that building one
 * per message shows up in a long transcript, and these have no per-call configuration.
 */
const clock = new Intl.DateTimeFormat(LOCALE, {
  timeZone: IST,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const full = new Intl.DateTimeFormat(LOCALE, {
  timeZone: IST,
  dateStyle: "medium",
  timeStyle: "short",
  hour12: true,
});

const day = new Intl.DateTimeFormat(LOCALE, {
  timeZone: IST,
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** `4:31 pm` — the label that sits under a message. */
export function istTime(iso: string): string {
  // en-IN renders the day period as "pm"; lowercase is what the rest of the transcript's
  // small type uses, and `toLocaleString` gives no way to ask for it directly.
  return clock.format(new Date(iso)).replace(/\s*([ap])\.?m\.?$/i, (_, p: string) => ` ${p}m`);
}

/** `21 Aug 2026, 4:31 pm IST` — the tooltip behind the short label. */
export function istFull(iso: string): string {
  return `${full.format(new Date(iso)).replace(/\s*([ap])\.?m\.?/i, (_, p: string) => ` ${p}m`)} IST`;
}

/** `21 Aug 2026` — for the divider between one day's messages and the next. */
export function istDay(iso: string): string {
  return day.format(new Date(iso));
}

/*
 * Numeric parts only, with the month named from a fixed table. ICU's short month names are not
 * stable across runtimes — en-IN spells September "Sept" in Node — and a label rendered on the
 * server and again in the browser has to be the same string in both.
 */
const dayMonth = new Intl.DateTimeFormat(LOCALE, {
  timeZone: IST,
  day: "numeric",
  month: "numeric",
});
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `12 Sep` — for dates that sit in a short list together, like the plan's version picker. */
export function istShortDay(iso: string): string {
  const parts = dayMonth.formatToParts(new Date(iso));
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = MONTHS[Number(parts.find((part) => part.type === "month")?.value) - 1] ?? "";
  return `${day} ${month}`.trim();
}

/**
 * Whether two instants land on different IST calendar days.
 *
 * Compared as formatted IST day strings rather than by subtracting timestamps: two messages
 * ninety minutes apart can straddle IST midnight, and any arithmetic on UTC milliseconds gets
 * that wrong by five and a half hours.
 */
export function crossesIstDay(previousIso: string, iso: string): boolean {
  return istDay(previousIso) !== istDay(iso);
}

/**
 * "2 hours ago", roughly. Precision past the hour is noise on a page about weeks of work.
 *
 * `now` defaults to the current instant but takes an explicit override so callers (tests, and
 * anything rendering a batch of timestamps against one shared "now") get a deterministic
 * result instead of one that drifts between calls.
 */
export function relativeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
