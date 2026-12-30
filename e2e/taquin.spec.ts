import { expect, test, type Browser, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function expectCleanAxe(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const summary = results.violations.map((violation) => `${violation.id}(${violation.nodes.length})`).join(", ");
  expect(summary, `violations axe sur ${label}`).toBe("");
}

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `debordement horizontal sur ${label}`).toBeLessThanOrEqual(1);
}

async function tilePositions(page: Page) {
  return page.evaluate(() =>
    Object.fromEntries(
      Array.from(document.querySelectorAll('button[aria-label^="Tuile "]'))
        .map((button) => [button.getAttribute("aria-label") ?? "", (button as HTMLElement).style.transform])
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
  );
}

async function mobileContext(browser: Browser, width: number, height: number) {
  return browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
}

test("accueil accessible et sans debordement sur trois formats", async ({ browser }) => {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ] as const) {
    const context = await mobileContext(browser, width, height);
    const page = await context.newPage();
    await page.goto("./", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: "Taquin" })).toBeVisible();
    await expectCleanAxe(page, `accueil ${width}x${height}`);
    await expectNoHorizontalOverflow(page, `accueil ${width}x${height}`);
    await context.close();
  }
});

test("demarrer, jouer aux fleches et annuler", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Démarrer", exact: true }).click();
  await expect(page.getByText("Prêt à jouer")).toHaveCount(0);
  const moves = page.locator('[data-metric="Coups"] p').nth(1);
  await expect(moves).toHaveText("0");
  await page.keyboard.press("ArrowRight");
  await expect(moves).toHaveText("1");
  await page.keyboard.press("ArrowDown");
  await expect(moves).toHaveText("2");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(moves).toHaveText("1");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(moves).toHaveText("0");
});

test("medaille, record historique, statistiques et relance", async ({ page }) => {
  await page.goto("./?debug=1");
  await page.evaluate(() => {
    localStorage.setItem("taquin-hylst-record-initiation", JSON.stringify({ moves: 100, time: 200_000 }));
  });
  await page.reload();
  await expect(page.locator('[data-metric="Meilleurs coups"] p').nth(1)).toHaveText("100");

  await page.getByRole("button", { name: "Démarrer", exact: true }).click();
  await page.evaluate(() => window.__taquinDebug?.prepareSolve(50));
  const tile15 = page.getByRole("button", { name: "Tuile 15" });
  await expect(tile15).toBeEnabled();
  await tile15.click();

  await expect(page.getByText("Niveau résolu", { exact: true })).toBeVisible();
  await expect(page.getByText("Médaille d'argent", { exact: true })).toBeVisible();
  await expect(page.getByText("51 coups en", { exact: false })).toBeVisible();

  const stored = await page.evaluate(() => ({
    best: JSON.parse(localStorage.getItem("taquin-hylst-record-initiation") ?? "null"),
    stats: JSON.parse(localStorage.getItem("taquin-hylst-stats-v1") ?? "null"),
  }));
  expect(stored.best.moves).toBe(51);
  expect(stored.stats.version).toBe(1);
  expect(stored.stats.levels.initiation.solved).toBe(1);
  expect(stored.stats.levels.initiation.bestMedal).toBe("silver");

  await page.reload();
  await expect(page.locator('[data-metric="Meilleurs coups"] p').nth(1)).toHaveText("51");
  await expect(page.locator('[data-metric="Résolus"] p').nth(1)).toHaveText("1");
  await expect(page.getByText("Médaille d'argent").first()).toBeVisible();

  await page.getByRole("button", { name: "Démarrer", exact: true }).click();
  const boardBeforeReplay = await tilePositions(page);
  await page.evaluate(() => window.__taquinDebug?.prepareSolve(50));
  await page.getByRole("button", { name: "Tuile 15" }).click();
  await expect(page.getByRole("button", { name: "Rejouer", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await expect(page.getByText("Niveau résolu", { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-metric="Coups"] p').nth(1)).toHaveText("0");
  await expect(page.getByRole("button", { name: "Remélanger", exact: true })).toBeVisible();
  expect(await tilePositions(page)).not.toEqual(boardBeforeReplay);
});

test("defi du jour deterministe, date et resultat", async ({ page }) => {
  await page.goto("./?debug=1");
  const dailyButton = page.getByRole("button", { name: "Lancer le défi du jour", exact: true });
  await expect(dailyButton).toBeVisible();
  const dateLabel = await page.locator("[data-daily-date]").textContent();
  expect(dateLabel).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);

  await dailyButton.click();
  await expect(page.getByRole("button", { name: "Relancer le défi", exact: true })).toBeVisible();
  const firstBoard = await tilePositions(page);
  const shuffledCount = Object.values(firstBoard).filter((value) => value !== "translate(0%, 0%)").length;
  expect(shuffledCount).toBeGreaterThan(0);

  await page.reload();
  await page.getByRole("button", { name: "Lancer le défi du jour", exact: true }).click();
  await expect(page.getByRole("button", { name: "Relancer le défi", exact: true })).toBeVisible();
  expect(await tilePositions(page)).toEqual(firstBoard);

  await page.evaluate(() => window.__taquinDebug?.prepareSolve(50));
  await page.getByRole("button", { name: "Tuile 15" }).click();
  await expect(page.getByText("Défi du jour réussi", { exact: true })).toBeVisible();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("taquin-hylst-daily-v1") ?? "null"));
  expect(log.version).toBe(1);
  expect(Object.keys(log.results)).toHaveLength(1);
  expect(Object.values(log.results)[0]).toMatchObject({ moves: 51 });

  await page.reload();
  await expect(page.getByRole("button", { name: "Refaire le défi", exact: true })).toBeVisible();
  await expect(page.getByText(/Série : 1 jour/)).toBeVisible();
});

test("axe et debordement en jeu, defi et victoire sur trois formats", async ({ browser }) => {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ] as const) {
    const context = await mobileContext(browser, width, height);
    const page = await context.newPage();
    await page.goto("./?debug=1", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Démarrer", exact: true }).click();
    await expectCleanAxe(page, `jeu ${width}x${height}`);
    await expectNoHorizontalOverflow(page, `jeu ${width}x${height}`);

    await page.evaluate(() => window.__taquinDebug?.prepareSolve(50));
    await page.getByRole("button", { name: "Tuile 15" }).click();
    await expect(page.getByText("Niveau résolu")).toBeVisible();
    await expectCleanAxe(page, `victoire ${width}x${height}`);
    await expectNoHorizontalOverflow(page, `victoire ${width}x${height}`);
    await context.close();
  }
});
