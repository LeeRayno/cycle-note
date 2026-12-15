// A day is a Gregorian ordinal, not an instant in the user's time zone.
// UTC is only used to map calendar fields to/from integer ordinals.
const DAY_MS = 86_400_000;
export type Day = number;
export type Span = { start: Day; end: Day }; // end is exclusive
export type Phase = "period" | "fertile" | "other";
export type Band = Span & { phase: Phase };
const WINDOW_DAYS = 28;
export const DEFAULT_LENGTH = 7;
export const MIN_START = Date.UTC(1000, 0, 1) / DAY_MS;
export const MAX_START = Date.UTC(9998, 11, 31) / DAY_MS;

export function defaultStart(now = new Date()): Day {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS;
}

export function iso(day: Day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function parseDay(input: string): Day | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
  const day = Date.parse(`${input}T00:00:00Z`) / DAY_MS;
  return day >= MIN_START && day <= MAX_START && iso(day) === input ? day : null;
}

export function parts(day: Day) {
  const d = new Date(day * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, date: d.getUTCDate() };
}

export function calendarText(locale: string) {
  const formatter = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", calendar: "gregory", ...options });
  const shortDate = formatter({ month: "short", day: "numeric" });
  const fullDate = formatter({ year: "numeric", month: "short", day: "numeric" });
  const monthYear = formatter({ month: "short", year: "numeric" });
  const shortMonth = formatter({ month: "short" });
  const dayOnly = formatter({ day: "numeric" });
  const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" });
  const number = new Intl.NumberFormat(locale);
  const date = (day: Day, year = false) => (year ? fullDate : shortDate).format(day * DAY_MS);
  const month = (day: Day) => shortMonth.format(day * DAY_MS);
  const yearFirst = monthYear.formatToParts(0)[0].type === "year";
  const monthFirst = shortDate.formatToParts(0)[0].type === "month";
  // Node, Chromium and WebKit disagree on spaces in unit strings (thin NBSP
  // vs ASCII, and spaces before CJK day units). Normalize so SSR matches hydrate.
  const duration = (count: number) => days.format(count)
    .replace(/\u202F/g, " ")
    .replace(/(\d)\s+(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu, "$1");

  return {
    month,
    dayNumber: number.format,
    duration,
    dateText: date,
    rangeText: ({ start, end }: Span) => {
      if (end === start + 1) return date(start);
      const last = end - 1;
      if (parts(start).month !== parts(last).month) return `${date(start)} – ${date(last)}`;
      // Build ranges by hand. Intl formatRange inserts thin spaces in Node that
      // Chromium does not, which breaks hydration for pt/tr/vi and similar locales.
      return monthFirst ? `${date(start)} – ${dayOnly.format(last * DAY_MS)}`
        : `${dayOnly.format(start * DAY_MS)} – ${date(last)}`;
    },
    monthText: ({ start, end }: Span) => {
      const last = end - 1;
      const from = parts(start);
      const to = parts(last);
      const firstTitle = monthYear.format(start * DAY_MS);
      if (from.month === to.month) return firstTitle;
      const lastTitle = monthYear.format(last * DAY_MS);
      const sameYear = from.year === to.year;
      return yearFirst ? `${firstTitle} — ${sameYear ? month(last) : lastTitle}`
        : `${sameYear ? month(start) : firstTitle} – ${lastTitle}`;
    },
  };
}

export function calculate(start: Day, length: number) {
  if (!Number.isInteger(start) || start < MIN_START || start > MAX_START)
    throw new RangeError("Invalid start date");
  if (!Number.isInteger(length) || length < 1 || length > 10)
    throw new RangeError("Invalid period length");

  const period = { start, end: start + length };
  // Estimate the ovulation preceding the selected period. The marker and
  // both endpoints belong to the ten highlighted days (5 + 1 + 4).
  const ovulation = start - 14;
  const fertile = { start: ovulation - 5, end: ovulation + 5 };
  const window = { start: fertile.start, end: Math.max(fertile.start + WINDOW_DAYS, period.end) };
  const first = parts(window.start);
  const last = parts(window.end - 1);
  const months = {
    start: window.start - first.date + 1,
    end: Date.UTC(last.year, last.month, 1) / DAY_MS,
  };

  // One rectangle per continuous phase, independent of month boundaries.
  const other: Span[] = [{ start: fertile.end, end: start }];
  if (period.end < window.end) other.push({ start: period.end, end: window.end });
  const bands: Band[] = [
    { ...fertile, phase: "fertile" },
    { ...other[0], phase: "other" },
    { ...period, phase: "period" },
  ];
  if (other[1]) bands.push({ ...other[1], phase: "other" });
  return { period, ovulation, fertile, other, bands, window, months };
}

export type Cycle = ReturnType<typeof calculate>;
