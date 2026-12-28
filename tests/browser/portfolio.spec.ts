import { test, expect } from '@playwright/test';

test('home fits one screen without scrolling and previews projects on hover', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [820, 1180],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.home-portrait img').first()).toBeVisible();
    await expect(page.locator('.home-projects a')).toHaveCount(5);
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth <= innerWidth,
        document.documentElement.scrollHeight <= innerHeight,
      ]),
      `${width}x${height}`,
    ).toEqual([true, true]);
    for (const target of [page.locator('.home-write'), page.locator('.home-links a').first()])
      expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.home-projects a').filter({ hasText: 'Qlinnt' }).hover();
  await expect(page.locator('.home-preview.is-shown')).toContainText('Revisión de calidad');
  await expect(page.locator('.home-portrait')).toHaveClass(/is-away/);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [slug, path] of [
      ['home', '/'],
      ['projects', '/proyectos'],
      ['case', '/proyectos/karuplan'],
      ['profile', '/perfil'],
    ]) {
      await page.goto(path);
      await page.locator('h1').waitFor();
      await page.screenshot({ path: `audit/portfolio-${slug}-${width}.png` });
    }
  }
});

test('contact opens as a sheet over the home and closes with Escape', async ({ page }) => {
  await page.goto('/');
  const sheet = page.locator('#contacto');
  await expect(sheet).toBeHidden();
  await page.getByRole('link', { name: 'Escribirme' }).click();
  await expect(sheet).toBeVisible();
  await expect(page.getByLabel('Tu nombre', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.locator('.home-write')).toBeFocused();
});

test('production home has real language routes, indexable metadata and structured data', async ({
  page,
  request,
}) => {
  for (const path of ['/', '/en']) {
    await page.goto(path);
    await expect(page.locator('.portfolio-site .home')).toBeVisible();
    await expect(page.locator('.concept-switcher')).toHaveCount(0);
    await expect(page.locator('meta[name=robots]')).toHaveCount(0);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      'https://www.denilson.me' + path,
    );
    const schema = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent())!,
    );
    expect(schema['@graph'].some((item: { '@type': string }) => item['@type'] === 'WebSite')).toBe(
      true,
    );
    expect(
      schema['@graph'].find((item: { '@type': string }) => item['@type'] === 'WebPage').url,
    ).toBe('https://www.denilson.me' + path);
    await page
      .getByRole('link', { name: path === '/' ? 'English' : 'Español', exact: true })
      .click();
    await expect(page).toHaveURL('http://127.0.0.1:4173' + (path === '/' ? '/en' : '/'));
  }
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('<loc>https://www.denilson.me/</loc>');
  expect(sitemap).toContain('<loc>https://www.denilson.me/en</loc>');
  expect(sitemap).not.toContain('concept');
});

test('case studies share the production navigation and document confirmed ownership, flow and challenge', async ({
  page,
}) => {
  const resources: string[] = [];
  page.on('request', (request) => resources.push(request.url()));
  for (const slug of ['karuplan', 'qlinnt']) {
    await page.goto('/proyectos/' + slug);
    await expect(page.locator('.portfolio-site')).toBeVisible();
    await expect(page.locator('.case-detail')).toContainText('Desarrollé el proyecto completo');
    await expect(page.locator('.case-journey li')).toHaveCount(3);
    const visit = page.getByRole('link', { name: 'Visitar el sitio', exact: true });
    await visit.hover();
    await expect(visit).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.locator('.case-challenge')).toContainText(
      slug === 'karuplan' ? 'red social' : 'escaneo',
    );
    if (slug === 'karuplan') await expect(page.locator('.chips')).toContainText('Cloudinary');
    await expect(page.locator('.case-next a')).toHaveAttribute(
      'href',
      '/proyectos/' + (slug === 'karuplan' ? 'qlinnt' : 'loudcover'),
    );
  }
  await page.goto('/proyectos/loudcover');
  await expect(page.locator('.case-facts')).toContainText('Código abierto · npm');
  await expect(page.getByRole('link', { name: 'Probar la demo', exact: true })).toHaveAttribute(
    'href',
    'https://denilsonlab.github.io/Loudcover/',
  );
  await expect(page.getByRole('link', { name: 'npm', exact: true })).toHaveAttribute(
    'href',
    'https://www.npmjs.com/package/loudcover',
  );
  await expect(page.locator('.case-journey li')).toHaveCount(3);
  await expect(page.locator('.case-next a')).toHaveAttribute('href', '/proyectos/accounty');
  expect(resources.some((url) => /DevPlay-|ConceptSite-|HomeSite-/.test(url))).toBe(false);
  await page.getByRole('link', { name: 'Denilson Arguello', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:4173/');
  await expect(page.locator('.home')).toBeVisible();
});

test('static home and case studies retain production styling and useful navigation without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  for (const path of ['/', '/en', '/proyectos/karuplan', '/en/projects/qlinnt']) {
    await page.goto(path);
    await expect(page.locator('.portfolio-site')).toHaveCSS(
      'background-color',
      'rgb(238, 234, 246)',
    );
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.goto('/');
  await page.getByLabel('Abrir navegación', { exact: true }).click();
  await expect(page.locator('.mobile-menu')).toBeVisible();
  await page.locator('.mobile-menu').getByRole('link', { name: 'Proyectos', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Proyectos');
  await context.close();
});
