import { Info, ShieldCheck } from "lucide-react";
import { localePath } from "@/i18n/config";
import { getDictionary, getLanguages } from "@/i18n/dictionary";
import { structuredData } from "@/lib/seo";
import { brandName } from "@/lib/site";
import CycleCalculator from "./CycleCalculator";
import Guide, { LanguagePicker } from "./Guide";

export default async function Home({ locale }: { locale: string }) {
  const [t, languages] = await Promise.all([getDictionary(locale), getLanguages()]);
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData(t)).replace(/</g, "\\u003c"),
      }} />
      <header>
        <div className="brand" lang="en">{brandName}</div>
        <div className="privacy"><ShieldCheck size={17} />{t.privacy}</div>
        <LanguagePicker path={localePath(locale)} label={t.language}>
          {languages.map(({ locale: lang, languageName }) => (
            <option key={lang} lang={lang} value={localePath(lang)}>{languageName}</option>
          ))}
        </LanguagePicker>
        <Guide t={t.guide} />
      </header>
      <section className="intro">
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </section>
      <CycleCalculator locale={locale} t={t.calculator} />
      <aside className="warning"><Info size={16} /><p>{t.warning}</p></aside>
      <section id="faq" className="learn" aria-labelledby="learn-title">
        <h2 id="learn-title">{t.learn.title}</h2>
        {t.learn.items.map(({ title, text }, index) => (
          <details key={title} open={index === 0}>
            <summary>{title}</summary>
            <p>{text}</p>
          </details>
        ))}
        <p className="reference">
          {t.learn.source}{" "}
          <a href="https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/"
            referrerPolicy="no-referrer" target="_blank">{t.learn.reference}</a>
        </p>
      </section>
      <footer>
        <nav aria-label={t.language}>
          {languages.map(({ locale: lang, languageName }) => (
            <a key={lang} lang={lang} hrefLang={lang} href={localePath(lang)} aria-current={locale === lang ? "page" : undefined}>
              {languageName}
            </a>
          ))}
        </nav>
      </footer>
    </main>
  );
}
