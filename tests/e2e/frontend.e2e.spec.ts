import { test, expect, type Page } from "@playwright/test";

/** Collects console errors so every page can assert there are none. */
function trackConsole(page: Page) {
  const errors: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => errors.push(error.message));

  return errors;
}

// The data comes from `pnpm seed`: the editor content and the player "turčin".
const locales = [
  { prefix: "", lang: "en", wall: "The Wall of Shame" },
  { prefix: "/sr-Latn", lang: "sr-Latn", wall: "Zid sramote" },
];

for (const { prefix, lang, wall } of locales) {
  test.describe(`Frontend (${lang})`, () => {
    test("home page has one h1, the right lang and a skip link", async ({ page }) => {
      const errors = trackConsole(page);

      await page.goto(`${prefix}/`);

      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page).toHaveTitle(/.+/);

      await page.keyboard.press("Tab");
      await expect(page.locator("a[href='#main-content']")).toBeFocused();

      expect(errors).toEqual([]);
    });

    test("wall page renders with the player cards and is keyboard operable", async ({ page }) => {
      const errors = trackConsole(page);

      await page.goto(`${prefix}/players`);

      await expect(page.locator("h1")).toHaveText(wall);
      await expect(page.locator("link[rel='canonical']")).toHaveCount(1);

      const card = page.getByRole("link", { name: "turčin" }).first();

      await card.focus();
      await expect(card).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/players\/turcin$/);

      expect(errors).toEqual([]);
    });

    test("case file has one h1, JSON-LD and safe external links", async ({ page }) => {
      const errors = trackConsole(page);

      await page.goto(`${prefix}/players/turcin`);

      await expect(page.locator("h1")).toHaveText("turčin");
      await expect(page.locator("script[type='application/ld+json']")).toHaveCount(1);

      const external = page.locator("a[target='_blank']");

      for (const link of await external.all()) {
        await expect(link).toHaveAttribute("rel", /noopener/);
      }

      expect(errors).toEqual([]);
    });
  });
}

test("the language switcher keeps the page", async ({ page }) => {
  await page.goto("/players/turcin");
  await page
    .getByRole("link", { name: /Srpski|SR/ })
    .first()
    .click();

  await expect(page).toHaveURL(/\/sr-Latn\/players\/turcin$/);
});

test("an unknown player is a 404", async ({ page }) => {
  const response = await page.goto("/players/does-not-exist");

  expect(response?.status()).toBe(404);
});

test("sitemap and robots exist", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");

  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("/players/turcin");
  expect((await request.get("/robots.txt")).status()).toBe(200);
});
