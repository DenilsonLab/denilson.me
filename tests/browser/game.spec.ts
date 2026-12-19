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
