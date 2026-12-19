/**
 * Date and time formatting per UI_UX_DESIGN.md §10.3: `21 Nov 2026`, relative within
 * seven days, 24-hour times, never raw ISO strings in the UI.
 */

const DAY_MS = 86_400_000;

type Formatters = {
  shortDay: Intl.DateTimeFormat;
  longDate: Intl.DateTimeFormat;
  dayAndMonth: Intl.DateTimeFormat;
  monthAndYear: Intl.DateTimeFormat;
  time24: Intl.DateTimeFormat;
};

function buildFormatters(timeZone?: string): Formatters {
  const zone = timeZone ? { timeZone } : {};
  return {
    shortDay: new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...zone,
    }),
    longDate: new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      ...zone,
    }),
    dayAndMonth: new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      ...zone,
    }),
    monthAndYear: new Intl.DateTimeFormat("en-GB", {
      month: "short",
      year: "numeric",
      ...zone,
    }),
    time24: new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...zone,
    }),
  };
}

const defaultFormatters = buildFormatters();
const zoneFormatters = new Map<string, Formatters>();

function formatters(timeZone?: string): Formatters {
  if (!timeZone) return defaultFormatters;
  const cached = zoneFormatters.get(timeZone);
  if (cached) return cached;
  try {
    const created = buildFormatters(timeZone);
    zoneFormatters.set(timeZone, created);
    return created;
  } catch {
    return defaultFormatters;
  }
}

/** Validate a tenant IANA zone, falling back to UTC for empty/invalid values. */
export function resolveTimeZone(value: string | null | undefined): string {
  const candidate = value?.trim();
  if (!candidate) return "UTC";
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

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

function dayKeyInTimeZone(value: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  let year = "";
  let month = "";
  let day = "";
  for (const part of parts) {
    if (part.type === "year") year = part.value;
    if (part.type === "month") month = part.value;
    if (part.type === "day") day = part.value;
  }
  return `${year}-${month}-${day}`;
}

/** `YYYY-MM-DD` for a date in a tenant timezone (safe for server rendering). */
export function isoDayInTimeZone(value: Date, timeZone: string): string {
  return dayKeyInTimeZone(value, resolveTimeZone(timeZone));
}

/** Shift a `YYYY-MM-DD` calendar day without timezone drift. */
export function shiftIsoDay(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return day;
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

export function formatTime(
  value: string | number | Date,
  { timeZone }: { timeZone?: string } = {},
): string {
  return formatters(timeZone).time24.format(toDate(value));
}

/**
 * `21 Nov 2026`. With `relative`, today/yesterday and the previous six days use
 * `Today`, `Yesterday` and `Tue 18 Nov` (UI_UX_DESIGN.md §10.3).
 */
export function formatDate(
  value: string | number | Date,
  { relative = false, timeZone }: { relative?: boolean; timeZone?: string } = {},
): string {
  const date = toDate(value);
  const zone = timeZone ? resolveTimeZone(timeZone) : undefined;
  const chosen = formatters(zone);
  if (relative) {
    const days = zone
      ? Math.round(
          (Date.parse(`${dayKeyInTimeZone(new Date(), zone)}T00:00:00Z`) -
            Date.parse(`${dayKeyInTimeZone(date, zone)}T00:00:00Z`)) /
            DAY_MS,
        )
      : Math.round(
          (startOfDay(new Date()).getTime() - startOfDay(date).getTime()) / DAY_MS,
        );
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days > 1 && days < 7) return chosen.shortDay.format(date);
  }
  return chosen.longDate.format(date);
}

/** `21 Nov 2026 · 14:30`. */
export function formatDateTime(
  value: string | number | Date,
  { relative = false, timeZone }: { relative?: boolean; timeZone?: string } = {},
): string {
  return `${formatDate(value, { relative, timeZone })} · ${formatTime(value, { timeZone })}`;
}

/** Weekday header for the timesheet and cards: `Mon 7 Dec`. */
export function formatWeekday(value: string | Date): string {
  const date = typeof value === "string" ? parseDay(value) : value;
  return defaultFormatters.shortDay.format(date);
}

/** `7 - 13 Dec 2026`, collapsing the repeated month and year. */
export function formatWeekRange(start: string, end: string): string {
  const from = parseDay(start);
  const to = parseDay(end);
  const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  if (sameMonth) {
    return `${from.getDate()} – ${to.getDate()} ${defaultFormatters.monthAndYear.format(to)}`;
  }
  if (from.getFullYear() === to.getFullYear()) {
    return `${defaultFormatters.dayAndMonth.format(from)} – ${defaultFormatters.dayAndMonth.format(to)} ${to.getFullYear()}`;
  }
  return `${defaultFormatters.longDate.format(from)} – ${defaultFormatters.longDate.format(to)}`;
}

export function isToday(value: string | Date): boolean {
  const date = typeof value === "string" ? parseDay(value) : value;
  return dayKey(date) === dayKey(new Date());
}
