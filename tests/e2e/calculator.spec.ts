import { expect, test, type Page } from "@playwright/test";

const input = (page: Page) => page.getByLabel("选择经期首日");
const handle = (page: Page) => page.getByRole("slider");
const viewport = (page: Page) => page.getByRole("region", { name: "横向日期尺" });
const stepWidth = (page: Page) => page.locator("[data-active=true]").evaluate(el => el.clientWidth);

async function expectFramed(page: Page) {
  const band = page.locator('[data-band="fertile"]');
  const step = await stepWidth(page);
  await expect(band).toHaveCSS("width", `${step * 10}px`);
  await expect(band).toBeInViewport({ ratio: 1 });
  await expect(page.locator("time")).toBeInViewport({ ratio: 1 });
  await expect(viewport(page).getByRole("button", { name: "游标后移一天" })).toBeInViewport({ ratio: 1 });
}

async function beginDrag(page: Page, offset = 0) {
  const box = (await handle(page).boundingBox())!;
  const x = box.x + box.width / 2 + offset;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(page.locator("[data-dragging=true]")).toBeVisible();
  return { x, y };
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-15T00:00:00Z"));
  await page.goto("/zh-CN/");
  await expect(input(page)).toHaveValue("2026-12-15");
});

test("initial render, keyboard navigation, date selection and reset", async ({ page }, info) => {
  await expect(page.locator("[data-active]")).toHaveCount(61);
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-01");
  await expect(page.locator('[data-phase="fertile"] dd')).toHaveText("11月26日 – 12月5日");
  await expectFramed(page);
  await expect(page.getByText("预计排卵日 = 经期首日 − 14 天")).toBeVisible();
  await expect(page.getByText(/含当天共 10 天/)).toBeVisible();
  const step = await stepWidth(page);
  await expect(page.locator('[data-band="period"]')).toHaveCSS("width", `${step * 7}px`);
  if (process.env.CAPTURE) await page.screenshot({ path: `test-results/${info.project.name}.png`, fullPage: true });
  await input(page).fill("2026-12-20");
  await handle(page).press("ArrowLeft");
  await expect(page.getByRole("heading", { name: "2026年11月 — 12月" })).toBeVisible();
  await page.getByRole("button", { name: "后一天" }).click();
  await expect(page.locator("[data-active]")).toHaveCount(31);
  await input(page).fill("2026-12-28");
  await expect(page.locator("[data-active]")).toHaveCount(62);
  await expect(page.locator('[data-phase="period"] dd')).toHaveText("12月28日 – 1月3日");
  await expect(page.locator('[data-band="period"]')).toHaveCount(1);
  for (let i = 0; i < 3; i++) await page.getByLabel("增加经期天数").click();
  await expect(page.getByLabel("增加经期天数")).toBeDisabled();
  await expect(page.locator('[data-band="period"]')).toHaveCSS("width", `${step * 10}px`);
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-14");
  await page.getByRole("button", { name: "恢复默认" }).click();
  await expect(input(page)).toHaveValue("2026-12-15");
  await expect(page.getByText(/^7\s*天$/)).toBeVisible();
  await page.getByRole("button", { name: "使用说明" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("关闭说明").click();
});

test("arrow clicks shift both dates by a single day without starting a drag", async ({ page, isMobile }) => {
  const step = async (name: string) => {
    const button = viewport(page).getByRole("button", { name });
    if (isMobile) await button.tap();
    else await button.click();
    await expect(page.locator("[data-dragging=false]")).toHaveCount(1);
    await expectFramed(page);
  };
  await input(page).fill("2026-12-05");
  await step("游标后移一天");
  await expect(input(page)).toHaveValue("2026-12-06");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-11-22");
  await step("游标前移一天");
  await step("游标前移一天");
  await expect(input(page)).toHaveValue("2026-12-04");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-11-20");
  await expect(page.locator('[data-phase="fertile"] dd')).toHaveText("11月15日 – 24日");
  await input(page).fill("2026-12-31");
  await step("游标后移一天");
  await expect(input(page)).toHaveValue("2027-01-01");
  await step("游标前移一天");
  await expect(input(page)).toHaveValue("2026-12-31");
});

test("clicking or tapping a day sets the period start and recalculates both bands", async ({ page, isMobile }) => {
  async function pick(value: string) {
    const day = page.locator(`[data-day="${value}"]`);
    if (isMobile) await day.tap();
    else await day.click();
    await expect(input(page)).toHaveValue(value);
    await expect(day).toHaveAttribute("aria-pressed", "true");
    await expectFramed(page);
  }
  await pick("2026-12-14");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-11-30");
  await expect(page.locator('[data-phase="fertile"] dd')).toHaveText("11月25日 – 12月4日");
  await expect(page.locator('[data-phase="period"] dd')).toHaveText("12月14日 – 20日");

  // The red label is read-only, but its day on the axis is still selectable.
  await pick("2026-11-30");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-11-16");
  await expect(page.locator('[data-phase="period"] dd')).toHaveText("11月30日 – 12月6日");
  await input(page).fill("2026-12-31");
  await pick("2027-01-02");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-19");
});

test("dragging back to the original day does not select it or block the next click", async ({ page }) => {
  const day = page.locator('[data-day="2026-12-10"]');
  const box = (await day.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y, { steps: 4 });
  await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
  await expect(input(page)).toHaveValue("2026-12-15");
  await day.click();
  await expect(input(page)).toHaveValue("2026-12-10");
});

test("ovulation is a read-only marker, reachable on a phone", async ({ page, isMobile }) => {
  if (isMobile) await page.getByRole("button", { name: "查看排卵日" }).tap();
  const marker = page.locator("time");
  await expect(marker).toBeInViewport({ ratio: 1 });
  const box = (await marker.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width, box.y + 20);
  await page.mouse.up();
  await expect(input(page)).toHaveValue("2026-12-15");
  await expect(page.locator("[data-ovulation=true] i")).toHaveCSS("height", "56px");
  if (isMobile) await page.getByRole("button", { name: "查看经期" }).tap();
  await expect(handle(page)).toBeInViewport({ ratio: 1 });
});

test("drag stays under the pointer across both month transitions", async ({ page }) => {
  await input(page).fill("2026-12-20");
  const step = await stepWidth(page);
  const { x, y } = await beginDrag(page);
  await page.mouse.move(x + step * 0.4, y);
  await expect(input(page)).toHaveValue("2026-12-20");
  await page.mouse.move(x + step * 0.65, y);
  await expect(input(page)).toHaveValue("2026-12-21");
  await page.mouse.move(x - step, y);
  await expect(input(page)).toHaveValue("2026-12-19");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-05");
  await expect(page.locator("[data-active]")).toHaveCount(61);
  const box = (await handle(page).boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - (x - step))).toBeLessThan(2);
  await expect(page.locator("[data-active=true] + [data-day] i")).not.toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  await page.mouse.move(x, y);
  await expect(page.locator("[data-active]")).toHaveCount(31);
  await page.mouse.up();
  await input(page).fill("2026-12-31");
  const next = await beginDrag(page);
  await page.mouse.move(next.x + step * 2, next.y + 80);
  await page.mouse.up();
  await expect(input(page)).toHaveValue("2027-01-02");
  await expectFramed(page);
  await expect(page.locator("[data-dragging=false]")).toHaveCount(1);
});

test("selected day itself is a drag target; browsing never edits the date", async ({ page }) => {
  const cell = (await page.locator("[data-active=true]").boundingBox())!;
  const x = cell.x + cell.width / 2;
  const y = cell.y + cell.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - cell.width * 2, y, { steps: 6 });
  await page.mouse.up();
  await expect(input(page)).toHaveValue("2026-12-13");
  await expectFramed(page);
  await viewport(page).evaluate(el => { el.scrollLeft = 0; });
  await expect(input(page)).toHaveValue("2026-12-13");
});

test("dragging the ruler reveals the full cross-year period without editing dates", async ({ page }) => {
  await input(page).fill("2026-12-31");
  const view = viewport(page);
  const period = page.locator('[data-band="period"]');
  const box = (await view.boundingBox())!;
  const band = (await period.boundingBox())!;
  const scroll = () => view.evaluate(el => el.scrollLeft);
  const initial = await scroll();
  expect(band.x + band.width).toBeGreaterThan(box.x + box.width);

  const x = box.x + box.width * 0.75;
  const y = band.y + band.height / 2;
  const distance = Math.round(box.width / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - distance, y, { steps: 6 });
  await page.mouse.up();
  await expect(period).toBeInViewport({ ratio: 1 });
  expect(await scroll()).toBeGreaterThan(initial);
  await expect(input(page)).toHaveValue("2026-12-31");
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-12-17");

  // Start on the tick area and release beyond the viewport.
  await page.mouse.move(x - distance, band.y - 12);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 10, band.y - 12, { steps: 6 });
  await page.mouse.up();
  await expect.poll(scroll).toBe(0);
  await expect(input(page)).toHaveValue("2026-12-31");
  await page.getByLabel("游标后移一天").click();
  await expect(input(page)).toHaveValue("2027-01-01");
});

test("escape, lost pointer and resizing revert to the committed date", async ({ page }) => {
  const scroll = () => viewport(page).evaluate(el => el.scrollLeft);
  const before = await scroll();
  const step = await stepWidth(page);
  for (const cause of ["escape", "pointercancel", "resize"]) {
    const { x, y } = await beginDrag(page);
    await page.mouse.move(x - step * 2, y);
    await expect(input(page)).toHaveValue("2026-12-13");
    if (cause === "escape") await page.keyboard.press("Escape");
    if (cause === "pointercancel") await handle(page).dispatchEvent("pointercancel", { pointerId: 1 });
    if (cause === "resize") await page.evaluate(() => window.dispatchEvent(new Event("resize")));
    await page.mouse.up();
    await expect(input(page)).toHaveValue("2026-12-15");
    expect(await scroll()).toBe(before);
  }
});

test("edge scrolling and reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByRole("button", { name: "恢复默认" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const view = (await viewport(page).boundingBox())!;
  const { y } = await beginDrag(page);
  await page.mouse.move(view.x + view.width - 3, y);
  await expect(input(page)).toHaveValue(/2027-01-/);
  await expect(page.locator("[data-active=true] + [data-day] i")).toHaveCSS("transform", "none");
  await page.mouse.up();
  await expectFramed(page);
  const end = (await handle(page).boundingBox())!;
  expect(end.x + end.width).toBeLessThanOrEqual(view.x + view.width + 1);
});

test("a change after manual scrolling always restores the complete red band", async ({ page }) => {
  for (const width of [320, 375, 430, 768, 1200]) {
    await page.setViewportSize({ width, height: 860 });
    await viewport(page).evaluate(el => { el.scrollLeft = el.scrollWidth; });
    await page.getByRole("button", { name: "后一天", exact: true }).click();
    await expectFramed(page);
    await input(page).fill("2027-01-15");
    await expectFramed(page);
    await handle(page).press("ArrowLeft");
    await expectFramed(page);
  }
});

test("visible red days move with the selection, not with the viewport", async ({ page }) => {
  const step = await stepWidth(page);
  const scroll = () => viewport(page).evaluate(el => el.scrollLeft);
  const initial = await scroll();
  await viewport(page).getByRole("button", { name: "游标后移一天" }).click();
  await expect(input(page)).toHaveValue("2026-12-16");
  expect(await scroll()).toBe(initial);
  const { x, y } = await beginDrag(page);
  await page.mouse.move(x - step, y);
  await page.mouse.up();
  await expect(input(page)).toHaveValue("2026-12-15");
  expect(await scroll()).toBe(initial);
  await input(page).fill("2026-12-17");
  expect(await scroll()).toBe(initial);
  await handle(page).press("ArrowLeft");
  expect(await scroll()).toBe(initial);
  await input(page).fill("2026-12-05");
  expect(await scroll()).toBe(15 * step);
  await expectFramed(page);
});

test("date bands use the marker colors and legible numerals", async ({ page }) => {
  const colors = await page.evaluate(() => {
    const bg = (selector: string) => getComputedStyle(document.querySelector(selector)!).backgroundColor;
    return {
      period: bg('[data-band="period"]'),
      fertile: bg('[data-band="fertile"]'),
      marker: getComputedStyle(document.querySelector('[role="slider"]')!.parentElement!).backgroundColor,
      ovulation: bg("time"),
      digits: getComputedStyle(document.querySelector('[data-highlighted=true] span:last-child')!).color,
    };
  });
  expect(colors.fertile).toBe(colors.ovulation);
  expect(colors.period).toBe(colors.marker);
  expect(colors.fertile).not.toBe(colors.period);
  expect(colors.digits).toBe("rgb(255, 255, 255)");
});

test("one 8 ms vibration per changed notch on a coarse pointer", async ({ page }) => {
  await page.evaluate(() => {
    const match = window.matchMedia.bind(window);
    window.matchMedia = q => match(q === "(pointer: coarse)" ? "all" : q);
    Object.defineProperty(navigator, "vibrate", { value: (ms: number) => {
      const root = document.documentElement;
      root.dataset.pulses = (root.dataset.pulses ?? "") + `${ms},`;
      return true;
    } });
  });
  const step = await stepWidth(page);
  const { x, y } = await beginDrag(page);
  await page.mouse.move(x - step * 0.75, y);
  await expect(input(page)).toHaveValue("2026-12-14");
  await page.mouse.move(x - step, y, { steps: 4 });
  await expect(page.locator("html")).toHaveAttribute("data-pulses", "8,");
  await page.mouse.move(x - step * 2, y);
  await page.mouse.up();
  await expect(page.locator("html")).toHaveAttribute("data-pulses", "8,8,");
});

test("edits remain local and are not restored after reload", async ({ page }) => {
  const requests: string[] = [];
  const messages: string[] = [];
  page.on("request", r => requests.push(r.url()));
  page.on("console", m => messages.push(m.text()));
  await input(page).fill("2028-02-16");
  await page.getByLabel("减少经期天数").click();
  await expect(page.locator("[data-active]")).toHaveCount(60);
  expect(await page.evaluate(() => [location.search, location.hash, document.cookie, localStorage.length, sessionStorage.length]))
    .toEqual(["", "", "", 0, 0]);
  expect(requests).toEqual([]);
  expect(messages.join(" ")).not.toContain("2028-02-16");
  await page.reload();
  await expect(input(page)).toHaveValue("2026-12-15");
});

test("today stays on the device date when changing the period or resetting", async ({ page }) => {
  const today = page.locator('[aria-current="date"]');
  const badge = page.locator("fieldset small");
  await expect(today).toHaveAttribute("data-day", "2026-12-15");
  await expect(today).toHaveAttribute("aria-label", /今天/);
  await page.getByLabel("减少经期天数").click();
  await expect(badge).toHaveText("示例");
  await input(page).fill("2026-12-29");
  await expect(badge).toHaveCount(0);
  await expect(today).toHaveAttribute("data-ovulation", "true");
  await expect(today).toHaveAttribute("data-day", "2026-12-15");
  await input(page).fill("2027-03-12");
  await expect(today).toHaveCount(0);
  await page.getByRole("button", { name: "恢复默认" }).click();
  await expect(today).toHaveAttribute("data-active", "true");
  await expect(badge).toHaveText("示例");
  await expect(page.getByText(/^7\s*天$/)).toBeVisible();
});

test("returning after midnight updates today without overwriting a chosen date", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-15T16:00:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(input(page)).toHaveValue("2026-12-16");
  await input(page).fill("2026-12-10");
  await page.clock.setFixedTime(new Date("2026-12-16T16:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator('[aria-current="date"]')).toHaveAttribute("data-day", "2026-12-17");
  await expect(input(page)).toHaveValue("2026-12-10");
  await page.getByRole("button", { name: "恢复默认" }).click();
  await expect(input(page)).toHaveValue("2026-12-17");
});

test("device calendar day at a time-zone boundary", async ({ browser }) => {
  for (const [timezoneId, expected] of [["Asia/Shanghai", "2027-01-01"], ["America/Los_Angeles", "2026-12-31"]]) {
    const page = await browser.newPage({ timezoneId });
    await page.clock.setFixedTime(new Date("2026-12-31T16:30:00Z"));
    await page.goto("/zh-CN/");
    await expect(input(page)).toHaveValue(expected);
    await expect(page.locator('[aria-current="date"]')).toHaveAttribute("data-day", expected);
    await page.close();
  }
});
