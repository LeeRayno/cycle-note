import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { localePath, locales, translatedLocales } from "../../src/i18n/config";
import type { Messages } from "../../src/i18n/dictionary";

const messages: Record<string, Messages> = Object.fromEntries(locales.map(locale => [
  locale, JSON.parse(readFileSync(`locales/${locale}.json`, "utf8")),
]));

const preview = process.env.SEO_NOINDEX === "1" ||
  (process.env.WORKERS_CI_BRANCH && process.env.WORKERS_CI_BRANCH !== "main");
const origin = process.env.SITE_URL?.trim() ? new URL(process.env.SITE_URL).origin : null;
const base = !origin || origin === "https://cycle-calc.com" ? "https://www.cycle-calc.com" : origin;
const brand = "Cycle Calculator";

test("English is the default and language links retain no health data", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(new Date("2026-12-15T00:00:00Z"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("combobox").locator("option")).toHaveText(locales.map(code => messages[code].languageName));
  await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "Dec 15, 2026");
  await expect(page.locator('[data-phase="fertile"] dd')).toHaveText("Nov 26 – Dec 5");
  if (process.env.CAPTURE) await page.screenshot({ path: `test-results/${info.project.name}-en.png`, fullPage: true });
  await page.getByLabel("Move period start one day later").click();
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-02");
  for (const locale of translatedLocales) {
    const t = messages[locale];
    await page.getByRole("combobox", { name: "Language" }).selectOption({ label: t.languageName });
    await expect(page).toHaveURL(localePath(locale));
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByLabel(t.calculator.choose, { exact: true })).toHaveValue("2026-12-15");
    if (locale === "zh-CN") await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "2026年12月15日");
    await page.getByLabel(t.calculator.later, { exact: true }).click();
    await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-02");
    await page.getByRole("combobox", { name: t.language }).selectOption({ label: "English" });
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "Dec 15, 2026");
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(messages.en.title);
});

test("unknown locales and duplicate English paths are absent from the export", async ({ request }) => {
  for (const path of ["/en/", "/not-a-locale/"]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test("localized controls and calendar markers fit narrow screens", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-12-15T00:00:00Z"));
  for (const locale of locales) {
    await page.goto(localePath(locale));
    await page.getByRole("slider").waitFor();
    await expect(page.locator('[aria-current="date"]')).toHaveAttribute("data-day", "2026-12-15");
    for (const width of [320, 390, 768, 900]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(async () => page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const problems: string[] = [];
        if (document.documentElement.scrollWidth > innerWidth) problems.push("page overflow");
        if (box("header .brand").right > box("header select").left) problems.push("brand overlap");
        if (box("header select").width < 84) problems.push("language picker too narrow");
        if (box("fieldset small").right > box("fieldset > button").left) problems.push("reset overlap");
        const view = box("[data-scrollable]");
        const marker = box("time");
        if (marker.left < view.left - 1) problems.push("ovulation clipped");
        if (marker.right > box('[role="slider"]').left - 32) problems.push("markers overlap");
        if (box("[data-band=fertile]").right > view.right + 1) problems.push("red band clipped");
        return problems;
      }), { timeout: 3_000 }).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test("English controls and labels fit phone, tablet and desktop screens", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Choose period start date").fill("2026-12-31");
  await expect(page.locator('[data-phase="period"] dd')).toHaveText("Dec 31 – Jan 6");
  for (const width of [320, 390, 480, 768, 900, 1200]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.getByRole("combobox")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Reset" })).toBeInViewport({ ratio: 1 });
  }
});

test.describe("static search metadata", () => {
  test.use({ javaScriptEnabled: false });

  for (const locale of locales) {
    test(`crawler can read ${locale} without executing JavaScript`, async ({ page, request }, info) => {
      const t = messages[locale];
      await page.goto(localePath(locale));
      await expect(page).toHaveTitle(t.seo.title);
      expect(t.seo.title.endsWith(` – ${brand}`)).toBe(true);
      await expect(page.locator("header .brand")).toHaveText(brand);
      await expect(page.locator('meta[name="application-name"]')).toHaveAttribute("content", brand);
      await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", brand);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
      const calculator = page.getByRole("region", { name: t.calculator.region, exact: true });
      await expect(calculator.locator("small")).toHaveText(t.calculator.example);
      await expect(calculator.getByRole("button", { name: t.calculator.reset })).toBeVisible();
      await expect(calculator.getByLabel(t.calculator.choose, { exact: true })).toHaveValue("2026-12-15");
      await expect(calculator.getByRole("slider")).toHaveAttribute("aria-valuenow", String(Date.parse("2026-12-15T00:00:00Z") / 86_400_000));
      await expect(calculator.locator("[data-active=true]")).toHaveAttribute("data-day", "2026-12-15");
      await expect(calculator.locator('[aria-current="date"]')).toHaveAttribute("data-day", "2026-12-15");
      await expect(calculator.locator("time")).toHaveAttribute("datetime", "2026-12-01");
      await expect(calculator.locator("[data-ovulation=true]")).toHaveAttribute("data-day", "2026-12-01");
      await expect(calculator.locator("[data-phase] dd")).toHaveCount(3);
      await expect(calculator.getByText(t.calculator.formula)).toBeVisible();
      await expect(calculator.locator("b")).toHaveText(t.calculator.offset);
      if (locale === "zh-CN") {
        await expect(calculator.locator("[data-phase] dd")).toHaveText([
          "12月15日 – 21日", "11月26日 – 12月5日", "12月6日 – 14日、12月22日 – 23日",
        ]);
        if (process.env.CAPTURE) await calculator.screenshot({ path: `test-results/${info.project.name}-static.png` });
      }
      await expect(calculator.locator("[data-band=fertile]")).toHaveCount(1);
      await expect(calculator.locator("[data-band=period]")).toHaveCount(1);
      await expect(calculator.locator("[data-band=other]")).toHaveCount(2);
      await page.setViewportSize({ width: 320, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await expect(page.locator("meta[name=description]")).toHaveAttribute("content", t.seo.description);
      await expect(page.locator("meta[name=keywords]")).toHaveAttribute("content", /.+/);
      await expect(page.locator("meta[property='og:title']")).toHaveAttribute("content", t.seo.title);
      await expect(page.locator("meta[property='og:locale']")).toHaveAttribute("content", t.ogLocale);
      await expect(page.locator("footer a[hreflang]")).toHaveCount(locales.length);
      await expect(page.locator("footer a[aria-current]")).toHaveAttribute("href", localePath(locale));
      await expect(page.locator("meta[name='twitter:title']")).toHaveAttribute("content", t.seo.title);
      const faq = page.locator("#faq");
      await expect(faq.locator("details")).toHaveCount(t.learn.items.length);
      const questions = await faq.locator("details summary").allTextContents();
      const answers = await faq.locator("details p").allTextContents();
      const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
      expect(schema).toMatchObject({
        "@type": "WebPage", name: t.seo.title, inLanguage: locale,
        mainEntity: { "@type": "WebApplication", name: brand, alternateName: t.title, inLanguage: locale },
        isPartOf: { name: brand, inLanguage: locales },
        hasPart: {
          "@type": "FAQPage", inLanguage: locale, name: await faq.locator("h2").textContent(),
          mainEntity: questions.map((name, index) => ({
            "@type": "Question", name,
            acceptedAnswer: { "@type": "Answer", text: answers[index] },
          })),
        },
      });
      const robots = await (await request.get("/robots.txt")).text();
      const xml = await (await request.get("/sitemap.xml")).text();
      const ads = await (await request.get("/ads.txt")).text();
      const canonical = page.locator('link[rel="canonical"]');
      if (preview) {
        await expect(canonical).toHaveCount(0);
        expect(schema.hasPart["@id"]).toBeUndefined();
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
        expect(xml).not.toContain("<loc>");
        expect(robots).not.toContain("Sitemap:");
        expect(ads).not.toContain("pub-");
        return;
      }
      const url = base + localePath(locale);
      await expect(canonical).toHaveAttribute("href", url);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index,/);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", url);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${base}/share.png`);
      expect(schema.url).toBe(url);
      expect(schema.mainEntity.url).toBe(url);
      expect(schema.isPartOf.url).toBe(`${base}/`);
      expect(schema.hasPart["@id"]).toBe(`${url}#faq`);
      expect(robots).toContain(`Sitemap: ${base}/sitemap.xml`);
      const entries = xml.split("<url>").slice(1).map(entry => entry.split("</url>")[0]);
      expect(entries).toHaveLength(locales.length);
      const entry = entries.find(entry => entry.includes(`<loc>${url}</loc>`));
      await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(locales.length + 1);
      for (const lang of [...locales, "x-default"]) {
        const path = lang === "x-default" ? "/" : localePath(lang);
        await expect(page.locator(`link[hreflang="${lang}"]`)).toHaveAttribute("href", base + path);
        expect(entry).toContain(`hreflang="${lang}" href="${base + path}"`);
      }
      const token = process.env.GOOGLE_SITE_VERIFICATION;
      if (token) await expect(page.locator('meta[name="google-site-verification"]')).toHaveAttribute("content", token);
      const client = process.env.ADSENSE_CLIENT_ID;
      if (client) {
        await expect(page.locator('meta[name="google-adsense-account"]')).toHaveAttribute("content", client);
        expect(ads.trim()).toBe(`google.com, ${client.slice(3)}, DIRECT, f08c47fec0942fa0`);
      }
    });
  }
});
