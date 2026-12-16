// Browser checks at desktop and phone size. Run with: npm run test:browser
import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const page of readdirSync(new URL("../", import.meta.url)).filter((f) => f.endsWith(".html"))) {
  test(`${page} loads cleanly and fits the screen`, async ({ page: tab }) => {
    const problems = [];
    tab.on("pageerror", (e) => problems.push(`script error: ${e.message}`));
    tab.on("response", (r) => {
      if (r.url().startsWith("http://127.0.0.1") && r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
    });
    await tab.goto(`/${page}`);
    await expect(tab.locator("h1, h2").first()).toBeVisible();
    const overflow = await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test("the menu opens and closes", async ({ page }) => {
  await page.goto("/index.html");
  const button = page.locator("#menu-btn");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.locator("#drawer-close").click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("a chosen theme survives changing page", async ({ page }) => {
  await page.goto("/index.html");
  await page.locator("#theme-btn").click();
  await page.locator('#theme-menu [data-value="terminal"]').click();
  await page.goto("/projects.html");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "terminal");
});
