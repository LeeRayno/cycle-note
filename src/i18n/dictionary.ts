import { cache } from "react";
import template from "../../locales/en.json";
import { locales } from "./config";

export type Messages = typeof template;
export type CalculatorProps = { locale: string; t: Messages["calculator"] };

function checkFields(value: unknown, example: unknown, key: string) {
  if (Array.isArray(example)) {
    if (!Array.isArray(value) || !value.length) throw new Error(`${key}: expected a non-empty array`);
    value.forEach((entry, index) => checkFields(entry, example[0], `${key}[${index}]`));
  } else if (example && typeof example === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${key}: expected an object`);
    for (const [name, field] of Object.entries(example)) {
      checkFields((value as Record<string, unknown>)[name], field, `${key}.${name}`);
    }
  } else if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${key}: missing or empty translation`);
  }
}

export function validateDictionary(locale: string, data: unknown): asserts data is Messages {
  const file = `locales/${locale}.json`;
  checkFields(data, template, file);
  const { locale: code, ogLocale } = data as Messages;
  if (code !== locale) throw new Error(`${file}: locale must match the filename`);
  if (!/^[a-z]{2,3}_[A-Z]{2}$/.test(ogLocale) || ogLocale.split("_")[0] !== locale.split("-")[0]) {
    throw new Error(`${file}: expected ogLocale in language_REGION format`);
  }
}

// Server components receive a dictionary; client components receive only
// the sections of the active language that they render.
export const getDictionary = cache(async (locale: string) => {
  if (!locales.includes(locale)) throw new Error(`Unsupported locale: ${locale}`);
  const data: unknown = (await import(`../../locales/${locale}.json`)).default;
  validateDictionary(locale, data);
  return data;
});

export const getLanguages = cache(() => Promise.all(locales.map(async locale => {
  const { languageName, ogLocale } = await getDictionary(locale);
  return { locale, languageName, ogLocale };
})));
