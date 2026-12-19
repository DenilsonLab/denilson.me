import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type GameHandle = {
  player: { body: { x: number } };
  zone: string;
  hour: number;
  debug: boolean;
  enterZone: (zone: string, x: number) => void;
};
const game = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const handle = (window as unknown as { __game: GameHandle }).__game;
    return { x: handle.player.body.x, zone: handle.zone, hour: handle.hour, debug: handle.debug };
  });

test('the game loads only on demand and answers to keyboard controls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(request.url()));
  await page.goto('/juego');
  await expect(page.locator('h1')).toHaveText('Globo de Feria');
  expect(scripts.some((url) => url.includes('GameView'))).toBe(false);

  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.locator('.game-canvas')).toBeVisible();
  await expect(page.locator('.game-hud')).toContainText('08:00');
  await expect(page.locator('.game-shell')).toBeFocused();

  const start = await game(page);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyD');
  expect((await game(page)).x).toBeGreaterThan(start.x + 20);

  // Walking off the left edge loads the neighbouring zone.
  await page.keyboard.down('KeyA');
  await expect.poll(async () => (await game(page)).zone, { timeout: 15000 }).toBe('arroyo');
  await page.keyboard.up('KeyA');

  await page.keyboard.press('F3');
  await expect(page.locator('.game-debug')).toContainText('NPCs');
  await expect(page.locator('.game-debug')).toContainText('physics');

  await page.evaluate(() =>
    (window as unknown as { __game: GameHandle }).__game.enterZone('plaza', 172),
  );
  await page.keyboard.press('KeyE');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Sol');
  await expect(dialog.getByRole('button', { name: /Comprar Tela/ })).toBeEnabled();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the English game page mirrors the Spanish one', async ({ page }) => {
  await page.goto('/en/game');
  await expect(page.locator('h1')).toHaveText('Fair Balloon');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('.game-hud')).toContainText('Workshop');
});

test('phones play in a full-screen arcade cabinet with big touch buttons', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/juego');
  await page.getByRole('button', { name: 'Jugar' }).click();
  const shell = page.locator('.game-shell.is-arcade');
  await expect(shell).toBeVisible();
  const box = (await shell.boundingBox())!;
  expect(box).toMatchObject({ x: 0, y: 0, width: 390, height: 664 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  for (const button of await page.locator('.game-touch button').all()) {
    const size = (await button.boundingBox())!;
    expect(size.width).toBeGreaterThanOrEqual(48);
    expect(size.x + size.width).toBeLessThanOrEqual(390);
  }
  const screen = (await page.locator('.game-screen').boundingBox())!;
  expect(screen.width).toBeGreaterThan(340);
  const right = (await page.locator('.game-touch-pad button').nth(1).boundingBox())!;
  const before = await game(page);
  await page.mouse.move(right.x + right.width / 2, right.y + right.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.up();
  expect((await game(page)).x).toBeGreaterThan(before.x + 10);
  const results = await new AxeBuilder({ page }).include('.game-shell').analyze();
  expect(results.violations).toEqual([]);
  await page.getByRole('button', { name: 'Salir del modo arcade' }).click();
  await expect(page.locator('.game-shell.is-arcade')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Juego en pausa' })).toBeVisible();
  await context.close();
});
