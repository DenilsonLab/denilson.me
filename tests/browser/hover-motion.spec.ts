import { test, expect } from '@playwright/test';

test('secondary buttons keep a light background and dark text on hover and keyboard focus', async ({
  page,
}) => {
  for (const path of ['/proyectos/karuplan', '/en/projects/karuplan']) {
    await page.goto(path);
    const button = page.locator('.case-detail .button-secondary');
    await button.hover();
    await expect(button).toHaveCSS('background-color', 'rgb(250, 248, 254)');
    await expect(button).toHaveCSS('color', 'rgb(31, 22, 54)');
    await button.focus();
    await page.mouse.move(0, 0);
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS('background-color', 'rgb(250, 248, 254)');
    await expect(button).toHaveCSS('color', 'rgb(31, 22, 54)');
  }
});

test('motion is available by default without a switch and honors the device preference', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const path of ['/', '/en', '/conceptos', '/conceptos/orbita']) {
    await page.goto(path);
    await expect(page.locator('.motion-control')).toHaveCount(0);
    const [selector, name] = path.endsWith('orbita')
      ? ['.nucleus-ring', 'nucleus-turn']
      : path.startsWith('/conceptos')
        ? ['.denibot-button img', /bot-hello/]
        : ['.name-letter >> nth=0', 'letter-in'];
    const animated = page.locator(selector as string);
    await expect(animated).toHaveCSS('animation-name', name);
    if (path === '/conceptos') {
      // Animate the visual without moving its clickable target.
      await expect(page.locator('.denibot-button')).toHaveCSS('animation-name', 'none');
      await page.getByRole('button', { name: 'Hablar con Deni.bot', exact: true }).click();
      await expect(page.locator('.denibot-response')).toContainText('coffee');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(animated).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(animated).not.toHaveCSS('animation-name', 'none');
  }
});
