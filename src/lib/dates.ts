/**
 * Date and time formatting per UI_UX_DESIGN.md §10.3: `21 Nov 2026`, relative within
 * seven days, 24-hour times, never raw ISO strings in the UI.
 */

const DAY_MS = 86_400_000;

const shortDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});
const longDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dayAndMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });
const time24 = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function toDate(value: string | number | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

/** Parse `YYYY-MM-DD` as a local calendar day, so timezones cannot shift the date. */
export function parseDay(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return toDate(value);
  return new Date(year, month - 1, day);
}

/** Local `YYYY-MM-DD` key for a calendar day. */
export function dayKey(value: Date | string): string {
  const date = typeof value === "string" ? parseDay(value) : value;
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatTime(value: string | number | Date): string {
  return time24.format(toDate(value));
}

/**
 * `21 Nov 2026`. With `relative`, today/yesterday and the previous six days use
 * `Today`, `Yesterday` and `Tue 18 Nov` (UI_UX_DESIGN.md §10.3).
 */
export function formatDate(
  value: string | number | Date,
  { relative = false }: { relative?: boolean } = {},
): string {
  const date = toDate(value);
  if (relative) {
    const days = Math.round(
      (startOfDay(new Date()).getTime() - startOfDay(date).getTime()) / DAY_MS,
    );
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days > 1 && days < 7) return shortDay.format(date);
  }
  return longDate.format(date);
}

/** `21 Nov 2026 · 14:30`. */
export function formatDateTime(
  value: string | number | Date,
  { relative = false }: { relative?: boolean } = {},
): string {
  return `${formatDate(value, { relative })} · ${formatTime(value)}`;
}

/** Weekday header for the timesheet and cards: `Mon 7 Dec`. */
export function formatWeekday(value: string | Date): string {
  const date = typeof value === "string" ? parseDay(value) : value;
  return shortDay.format(date);
}

/** `7 – 13 Dec 2026`, collapsing the repeated month and year. */
export function formatWeekRange(start: string, end: string): string {
  const from = parseDay(start);
  const to = parseDay(end);
  const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  if (sameMonth) {
    return `${from.getDate()} – ${to.getDate()} ${monthAndYear.format(to)}`;
  }
  if (from.getFullYear() === to.getFullYear()) {
    return `${dayAndMonth.format(from)} – ${dayAndMonth.format(to)} ${to.getFullYear()}`;
  }
  return `${longDate.format(from)} – ${longDate.format(to)}`;
}

export function isToday(value: string | Date): boolean {
  const date = typeof value === "string" ? parseDay(value) : value;
  return dayKey(date) === dayKey(new Date());
}
