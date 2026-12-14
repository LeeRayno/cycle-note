import { defaultLocale } from "@/i18n/config";
import { metadataFor } from "@/lib/seo";
import "../globals.css";

export function generateMetadata() {
  return metadataFor(defaultLocale);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang={defaultLocale}><body>{children}</body></html>;
}
