import fs from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { brandColors, monogramSvg } from '../src/config/brand.ts';

/**
 * Renders the 1200×630 social card in Chromium so it uses the site's real typeface
 * (Geologica) and duotone portrait. Set CHROMIUM_PATH to use a specific browser binary.
 */
export async function renderSocialCard() {
  const { ink, paper, violet, lime } = brandColors;
  const font = await fs.readFile(
    'node_modules/@fontsource-variable/geologica/files/geologica-latin-full-normal.woff2',
  );
  const portrait = await fs.readFile('public/profile-duo-448.webp');
  const html = `<!doctype html><html><head><style>
@font-face{font-family:G;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');font-weight:100 900}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:${paper};font-family:G;color:${ink};position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(520px circle at 880px 260px,${violet}29,transparent 70%)}
.sticker{position:absolute;left:118px;top:139px;width:400px;height:400px;border-radius:50%;background:${lime}}
.photo{position:absolute;left:90px;top:111px;width:400px;height:400px;border-radius:50%;object-fit:cover}
.text{position:absolute;left:590px;top:96px;right:70px}
.brand{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:620;letter-spacing:-.03em}
.mark{width:52px;height:52px;padding:6px;border-radius:15px;background:${ink}}
h1{margin-top:72px;font-size:112px;font-weight:700;line-height:.94;letter-spacing:-.055em}
p{margin-top:30px;font-size:34px;font-weight:420;line-height:1.3;color:#574d6e}
.url{position:absolute;left:590px;bottom:70px;font-size:26px;font-weight:520;padding:8px 20px;border:2px solid ${ink};border-radius:999px}
</style></head><body>
<div class="glow"></div><div class="sticker"></div>
<img class="photo" src="data:image/webp;base64,${portrait.toString('base64')}" alt="">
<div class="text">
<div class="brand"><svg class="mark" viewBox="0 0 64 64">${monogramSvg(lime)}</svg>denilson</div>
<h1>Denilson<br>Arguello</h1>
<p>Desarrollo web desde Paraguay.</p>
</div>
<div class="url">www.denilson.me</div>
</body></html>`;
  const browser = await chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    return { html, png: await page.screenshot({ type: 'png' }) };
  } finally {
    await browser.close();
  }
}
