import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto('http://localhost:3300', { waitUntil: 'networkidle' });
await page.screenshot({
  path: 'screenshots/desktop/01-light.png',
  fullPage: true,
});
await browser.close();
