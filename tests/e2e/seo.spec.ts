import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { localePath, locales, translatedLocales } from "../../src/i18n/config";
import type { Messages } from "../../src/i18n/dictionary";

const messages: Record<string, Messages> = Object.fromEntries(locales.map(locale => [
  locale, JSON.parse(readFileSync(`locales/${locale}.json`, "utf8")),
]));

test("English is the default and language links retain no health data", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-12-14T00:00:00Z"));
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
    await expect(page.getByLabel(t.calculator.choose)).toHaveValue("2026-12-15");
    if (locale === "zh-CN") await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "2026年12月15日");
    await page.getByLabel(t.calculator.later).click();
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
    test(`crawler can read ${locale} without executing JavaScript`, async ({ page, request }) => {
      const t = messages[locale];
      await page.goto(localePath(locale));
      await expect(page).toHaveTitle(t.seo.title);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
      await expect(page.locator("meta[name=description]")).toHaveAttribute("content", t.seo.description);
      await expect(page.locator("meta[name=keywords]")).toHaveAttribute("content", /.+/);
      await expect(page.locator("meta[property='og:title']")).toHaveAttribute("content", t.seo.title);
      await expect(page.locator("meta[property='og:locale']")).toHaveAttribute("content", t.ogLocale);
      await expect(page.locator("footer a[hreflang]")).toHaveCount(locales.length);
      await expect(page.locator("footer a[aria-current]")).toHaveAttribute("href", localePath(locale));
      await expect(page.locator("meta[name='twitter:title']")).toHaveAttribute("content", t.seo.title);
      await expect(page.locator("details")).toHaveCount(t.learn.items.length);
      const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
      expect(schema).toMatchObject({
        "@type": "WebPage", inLanguage: locale, mainEntity: { "@type": "WebApplication", inLanguage: locale },
        isPartOf: { inLanguage: locales },
      });
      const robots = await (await request.get("/robots.txt")).text();
      const xml = await (await request.get("/sitemap.xml")).text();
      const ads = await (await request.get("/ads.txt")).text();
      const canonical = page.locator('link[rel="canonical"]');
      const origin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : null;
      if (!origin && !await canonical.count()) {
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
        expect(xml).not.toContain("<loc>");
        expect(robots).not.toContain("Sitemap:");
        expect(ads).not.toContain("pub-");
        return;
      }
      const base = origin ?? new URL((await canonical.getAttribute("href"))!).origin;
      const url = base + localePath(locale);
      await expect(canonical).toHaveAttribute("href", url);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index,/);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", url);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${base}/share.png`);
      expect(schema.url).toBe(url);
      expect(robots).toContain(`Sitemap: ${base}/sitemap.xml`);
      expect(xml).toContain(`<loc>${url}</loc>`);
      expect(xml.match(/<loc>/g)).toHaveLength(locales.length);
      for (const lang of [...locales, "x-default"]) {
        const path = lang === "x-default" ? "/" : localePath(lang);
        await expect(page.locator(`link[hreflang="${lang}"]`)).toHaveAttribute("href", base + path);
        expect(xml.split(`hreflang="${lang}"`)).toHaveLength(locales.length + 1);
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
