export const brandName = "Cycle Calculator";

// Static exports cannot inspect the request host. Both production hostnames
// must publish the same www URLs, including when SITE_URL was left empty.
const canonicalOrigin = "https://www.cycle-calc.com";

function productionOrigin(value?: string) {
  const url = new URL(value?.trim() || canonicalOrigin);
  if (url.protocol !== "https:" || url.pathname !== "/" || url.username || url.password ||
      url.search || url.hash || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("SITE_URL must be the public HTTPS origin, without a path or query.");
  }
  return url.hostname === "cycle-calc.com" ? canonicalOrigin : url.origin;
}

const preview = process.env.NODE_ENV !== "production" || process.env.SEO_NOINDEX === "1" ||
  (process.env.WORKERS_CI_BRANCH && process.env.WORKERS_CI_BRANCH !== "main");
export const site = preview ? undefined : productionOrigin(process.env.SITE_URL);
export const verification = site ? process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined : undefined;
export const adsense = site ? process.env.ADSENSE_CLIENT_ID?.trim() || undefined : undefined;

if (adsense && !/^ca-pub-\d{16}$/.test(adsense)) {
  throw new Error("ADSENSE_CLIENT_ID must be ca-pub- followed by 16 digits.");
}
if (verification && !/^[\w-]+$/.test(verification)) {
  throw new Error("GOOGLE_SITE_VERIFICATION must contain only the meta tag's content value.");
}
