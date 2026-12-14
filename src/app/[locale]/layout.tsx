import { translatedLocales } from "@/i18n/config";
import { metadataFor } from "@/lib/seo";
import "../globals.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return translatedLocales.map(locale => ({ locale }));
}

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return metadataFor((await params).locale);
}

export default async function Layout({ children, params }: Props) {
  const { locale } = await params;
  return <html lang={locale}><body>{children}</body></html>;
}
