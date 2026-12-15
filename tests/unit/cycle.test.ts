import { describe, expect, it } from "vitest";
import { calculate, calendarText, defaultStart, iso, parseDay } from "../../src/lib/cycle";
import { center, detent, nearest, rect, rulerLayout, weight } from "../../src/lib/ruler";

const day = (value: string) => parseDay(value)!;
const start = day("2026-12-15");
const { monthText, rangeText } = calendarText("zh-CN");

describe("calendar", () => {
  it("defaults to the local calendar day", () => {
    expect(iso(defaultStart(new Date(2026, 11, 14, 0, 1)))).toBe("2026-12-14");
    expect(iso(defaultStart(new Date(2028, 1, 29, 23, 59)))).toBe("2028-02-29");
  });

  it("makes a single seven-day band for the FAQ example", () => {
    const c = calculate(start, 7);
    expect(iso(c.ovulation)).toBe("2026-12-01");
    expect(c.bands.map(({ phase, start, end }) => [phase, iso(start), iso(end - 1)])).toEqual([
      ["fertile", "2026-11-26", "2026-12-05"],
      ["other", "2026-12-06", "2026-12-14"],
      ["period", "2026-12-15", "2026-12-21"],
      ["other", "2026-12-22", "2026-12-23"],
    ]);
    expect(rect(c.period, c.months.start)).toEqual({ left: 1408, width: 224 });
    expect(rect(c.fertile, c.months.start)).toEqual({ left: 800, width: 320 });
  });

  it.each([
    ["2026-12-05", "2026年11月 — 12月", 61, "2026-12-13"],
    ["2026-12-15", "2026年11月 — 12月", 61, "2026-12-23"],
    ["2026-12-19", "2026年11月 — 12月", 61, "2026-12-27"],
    ["2026-12-20", "2026年12月", 31, "2026-12-28"],
    ["2026-12-23", "2026年12月", 31, "2026-12-31"],
    ["2026-12-24", "2026年12月 — 2027年1月", 62, "2027-01-01"],
    ["2026-12-28", "2026年12月 — 2027年1月", 62, "2027-01-05"],
    ["2027-02-20", "2027年2月", 28, "2027-02-28"],
    ["2027-02-21", "2027年2月 — 3月", 59, "2027-03-01"],
    ["2028-02-21", "2028年2月", 29, "2028-02-29"],
  ])("%s: complete months, inclusive last day", (date, title, count, end) => {
    const c = calculate(day(date), 7);
    expect(monthText(c.months)).toBe(title);
    expect(c.months.end - c.months.start).toBe(count);
    expect(iso(c.window.end - 1)).toBe(end);
  });

  it("includes a tenth period day across years without shifting ovulation", () => {
    const c = calculate(day("2026-12-23"), 10);
    expect(rangeText(c.period)).toBe("12月23日 – 1月1日");
    expect(c.months.end).toBe(day("2027-02-01"));
    expect(c.fertile).toEqual(calculate(day("2026-12-23"), 1).fertile);
    expect(c.other).toHaveLength(1);
    expect(rangeText(calculate(start, 1).period)).toBe("12月15日");
    expect(rangeText(calculate(day("2026-03-06"), 7).period)).toBe("3月6日 – 12日");
  });

  it.each([
    ["2027-01-15", "2026-12-27", "2027-01-05"],
    ["2027-03-15", "2027-02-24", "2027-03-05"],
    ["2028-03-15", "2028-02-25", "2028-03-05"],
  ])("%s uses the actual previous month's length", (date, first, last) => {
    const c = calculate(day(date), 7);
    expect(iso(c.fertile.start)).toBe(first);
    expect(iso(c.fertile.end - 1)).toBe(last);
  });

  it("rejects invalid values instead of normalizing dates", () => {
    for (const input of ["", "2027-02-29", "2026-10-32", "2026-00-01", "12/15/2026"])
      expect(parseDay(input)).toBeNull();
    for (const length of [0, 11, 1.5, NaN]) expect(() => calculate(start, length)).toThrow();
  });

  it("partitions every window in a regular and leap year, for all ten lengths", () => {
    const end = day("2029-01-01");
    for (let s = day("2027-01-01"); s < end; s++) {
      for (let n = 1; n <= 10; n++) {
        const c = calculate(s, n);
        const days = c.bands.flatMap(b => Array(b.end - b.start).fill(b.phase));
        expect(c.bands.every((b, i) => b.start === (c.bands[i - 1]?.end ?? s - 19))).toBe(true);
        expect(days.length).toBe(Math.max(28, 19 + n));
        expect(days.filter(p => p === "period").length).toBe(n);
        expect(c.ovulation).toBe(s - 14);
        expect(days.filter(p => p === "fertile").length).toBe(10);
        expect(c.months.start <= s - 19 && c.months.end >= c.window.end).toBe(true);
        expect(c.months.end - c.months.start).toBeLessThanOrEqual(62);
      }
    }
  });
});

it("maps positions to the nearest date and uses a symmetric dock curve", () => {
  for (let i = 0; i < 62; i++) expect(nearest(center(start + i, start), start)).toBe(start + i);
  expect(nearest(32, start)).toBe(start + 1);
  expect(weight(0)).toBe(1);
  expect(weight(-1)).toBe(weight(1));
  expect(weight(3)).toBe(0);
  expect(weight(5)).toBe(0);
});

it("resists motion within a day and suppresses chatter at the midpoint", () => {
  expect(detent(0.45, 0, 0).position).toBeLessThan(0.08);
  expect(detent(0.51, 0, 0).position).toBeGreaterThan(0.9);
  expect(detent(0.49, 1, 0).day).toBe(1);
  expect(detent(0.39, 1, 0).day).toBe(0);
  expect(detent(-0.51, 0, 0).day).toBe(-1);
  expect(detent(-0.49, -1, 0).day).toBe(-1);
  expect(detent(-4.8, -1, 0).day).toBe(-5);
});

it("fits the red range and the draggable marker at phone and desktop widths", () => {
  for (let width = 268; width <= 992; width++) {
    const c = calculate(start, 7);
    const { step, inset } = rulerLayout(width, start, c.window);
    expect(inset + 10 * step).toBeLessThanOrEqual(width);
    expect(inset + center(start, c.fertile.start, step) + (step < 22 ? 64 : 72)).toBeLessThanOrEqual(width);
  }
});
