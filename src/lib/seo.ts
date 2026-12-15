import type { Metadata } from "next";
import { defaultLocale, localePath, locales } from "@/i18n/config";
import { getDictionary, getLanguages, type Messages } from "@/i18n/dictionary";
import { adsense, brandName, site, verification } from "./site";

export const languages: Record<string, string> | undefined = site ? {
  ...Object.fromEntries(locales.map(locale => [locale, site + localePath(locale)])),
  "x-default": site + localePath(defaultLocale),
} : undefined;

export async function metadataFor(locale: string): Promise<Metadata> {
  const [dictionary, options] = await Promise.all([getDictionary(locale), getLanguages()]);
  const { title, description, keywords } = dictionary.seo;
  const url = languages?.[locale];
  const images = site ? [{ url: `${site}/share.png`, width: 1200, height: 630, alt: brandName }] : undefined;
  return {
    title, description, keywords: [...keywords, brandName],
    applicationName: brandName,
    metadataBase: site ? new URL(site) : null,
    alternates: url ? { canonical: url, languages } : undefined,
    robots: { index: Boolean(site), follow: true },
    openGraph: {
      type: "website", siteName: brandName, title, description, url, images,
      locale: dictionary.ogLocale,
      alternateLocale: options.filter(option => option.locale !== locale).map(option => option.ogLocale),
    },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
    verification: verification ? { google: verification } : undefined,
    other: adsense ? { "google-adsense-account": adsense } : undefined,
  };
}

export function structuredData({ locale, seo, title, learn }: Messages) {
  const url = languages?.[locale];
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    url,
    name: seo.title,
    description: seo.description,
    inLanguage: locale,
    isPartOf: {
      "@type": "WebSite", name: brandName, url: languages?.[defaultLocale], inLanguage: locales,
    },
    hasPart: {
      "@type": "FAQPage",
      "@id": url ? `${url}#faq` : undefined,
      name: learn.title,
      inLanguage: locale,
      mainEntity: learn.items.map(({ title, text }) => ({
        "@type": "Question",
        name: title,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    },
    mainEntity: {
      "@type": "WebApplication",
      name: brandName,
      alternateName: title,
      url, description: seo.description, inLanguage: locale,
      applicationCategory: "HealthApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  };
}
