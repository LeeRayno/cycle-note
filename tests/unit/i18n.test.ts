import { describe, expect, it } from "vitest";
import en from "../../locales/en.json";
import { defaultLocale, localePath, locales, translatedLocales } from "../../src/i18n/config";
import { getDictionary, getLanguages, validateDictionary } from "../../src/i18n/dictionary";
import { calendarText, parseDay } from "../../src/lib/cycle";

describe("locale discovery and validation", () => {
  it("uses a single root and validates every discovered dictionary", async () => {
    expect(locales[0]).toBe(defaultLocale);
    expect(localePath(defaultLocale)).toBe("/");
    expect(translatedLocales).not.toContain(defaultLocale);
    expect((await getLanguages()).map(item => item.locale)).toEqual(locales);
    for (const code of translatedLocales) {
      expect(localePath(code)).toBe(`/${code}/`);
      const dictionary = await getDictionary(code);
      expect(dictionary.guide.steps, code).toHaveLength(en.guide.steps.length);
      expect(dictionary.learn.items, code).toHaveLength(en.learn.items.length);
      expect(dictionary.seo.title, code).not.toBe(en.seo.title);
      expect(dictionary.warning, code).not.toBe(en.warning);
    }
    await expect(getDictionary("not-a-locale")).rejects.toThrow(/Unsupported locale/);
  });

  it("accepts a new locale without a registration entry and rejects inconsistent metadata", () => {
    const dictionary = { ...en, locale: "it", ogLocale: "it_IT", languageName: "Italiano" };
    expect(() => validateDictionary("it", dictionary)).not.toThrow();
    expect(() => validateDictionary("fr", dictionary)).toThrow(/filename/);
    expect(() => validateDictionary("it", { ...dictionary, ogLocale: "it-IT" })).toThrow(/ogLocale/);
  });

  it("reports the path of incomplete translations, including nested list entries", () => {
    expect(() => validateDictionary("en", { ...en, calculator: {} })).toThrow(/calculator\.region/);
    const learn = { ...en.learn, items: [en.learn.items[0], { title: "Test", text: " " }] };
    expect(() => validateDictionary("en", { ...en, learn })).toThrow(/items\[1\]\.text/);
  });
});

describe("calendar localization", () => {
  it("uses native day units, including languages with more than two plural forms", () => {
    expect(calendarText("en").duration(1)).toBe("1 day");
    expect(calendarText("en").duration(7)).toBe("7 days");
    const { duration } = calendarText("ru");
    expect([1, 2, 5].map(n => duration(n).replace(/\s/g, " "))).toEqual(["1 день", "2 дня", "5 дней"]);
  });

  it("keeps the same Gregorian day across languages and year boundaries", () => {
    const day = parseDay("2026-12-31")!;
    expect(calendarText("en").rangeText({ start: day, end: day + 2 })).toBe("Dec 31 – Jan 1");
    expect(calendarText("ja").dateText(day, true)).toBe("2026年12月31日");
    expect(calendarText("fr").dateText(day, true)).toMatch(/^31 .* 2026$/);
  });
});
