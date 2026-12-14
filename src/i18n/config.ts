import { readdirSync } from "node:fs";
import { join } from "node:path";

export const defaultLocale = "en";

// Only the build/server reads the directory. A URL can never select an
// arbitrary file, and the default language has no duplicate /en/ route.
const codes = readdirSync(join(process.cwd(), "locales"))
  .filter(file => file.endsWith(".json"))
  .map(file => file.slice(0, -5))
  .sort();

if (!codes.includes(defaultLocale)) throw new Error(`Missing locales/${defaultLocale}.json`);
for (const code of codes) {
  if (!/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2}|-\d{3})?$/.test(code) ||
      Intl.getCanonicalLocales(code)[0] !== code ||
      !Intl.DateTimeFormat.supportedLocalesOf(code).length) {
    throw new Error(`Unsupported locale filename: locales/${code}.json`);
  }
}

export const translatedLocales = codes.filter(code => code !== defaultLocale);
export const locales = [defaultLocale, ...translatedLocales];

export function localePath(locale: string) {
  return locale === defaultLocale ? "/" : `/${locale}/`;
}
