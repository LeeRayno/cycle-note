import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { languages as alternateUrls } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = alternateUrls;
  if (!languages) return [];
  return locales.map(locale => ({
    url: languages[locale], alternates: { languages },
  }));
}
