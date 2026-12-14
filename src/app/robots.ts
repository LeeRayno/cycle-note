import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  // Crawlers must be able to read the noindex tag on unconfigured builds.
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: site ? `${site}/sitemap.xml` : undefined,
  };
}
