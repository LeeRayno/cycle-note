// Static export has no request host. Use one explicit production origin for
// HTML, crawlers and structured data, never a guessed preview hostname.
function productionOrigin(value?: string) {
  if (!value?.trim()) return undefined;
  const url = new URL(value.trim());
  if (url.protocol !== "https:" || url.pathname !== "/" || url.username || url.password ||
      url.search || url.hash || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("SITE_URL must be the public HTTPS origin, without a path or query.");
  }
  return url.origin;
}

export const site = productionOrigin(process.env.SITE_URL);
export const verification = site ? process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined : undefined;
export const adsense = site ? process.env.ADSENSE_CLIENT_ID?.trim() || undefined : undefined;

if (adsense && !/^ca-pub-\d{16}$/.test(adsense)) {
  throw new Error("ADSENSE_CLIENT_ID must be ca-pub- followed by 16 digits.");
}
if (verification && !/^[\w-]+$/.test(verification)) {
  throw new Error("GOOGLE_SITE_VERIFICATION must contain only the meta tag's content value.");
}
