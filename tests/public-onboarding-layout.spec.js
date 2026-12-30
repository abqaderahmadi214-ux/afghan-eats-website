const { test, expect } = require('@playwright/test');

async function localOnly(page, lang) {
  await page.addInitScript(value => localStorage.setItem('ae_lang', value), lang);
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
}

for (const lang of ['en', 'fa']) {
  test(`public onboarding forms fit a 360px phone in ${lang}`, async ({ page }) => {
    await localOnly(page, lang);
    await page.route('**/api/trpc/operations.claimableRestaurants?**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ result: { data: { json: [{ id: '50-50-restaurant', name: '50/50 Restaurant', address: 'Herat', status: 'active', claimable: true }] } } }) }));
    await page.setViewportSize({ width: 360, height: 800 });
    for (const [route, selector] of [
      ['/claim?restaurant=50-50-restaurant', '#restaurantClaimForm'],
      ['/rider', '#raAuthForm']
    ]) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
      await expect(page.locator(selector)).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(361);
      const body = await page.locator(selector).boundingBox();
      expect(body.x).toBeGreaterThanOrEqual(0);
      expect(body.x + body.width).toBeLessThanOrEqual(361);
    }
    await expect(page.locator('input[name=nationalIdNumber], input[type=file]')).toHaveCount(0);
    await expect(page.locator('.ra-small').first()).toContainText(lang === 'fa' ? 'تأیید ایمیل' : 'email verification');
  });
}

test('careers keeps a retryable error after changing language', async ({ page }) => {
  await localOnly(page, 'en');
  await page.route('**/api/trpc/operations.publicCareerPositions?**', route => route.fulfill({
    status: 503, json: { error: { message: 'fixture timeout' } }, headers: { 'Access-Control-Allow-Origin': '*' }
  }));
  await page.goto('/careers', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Openings are temporarily unavailable.' })).toBeVisible();
  await page.locator('.ae-language-switch [data-ae-language="fa"]').click();
  await expect(page.locator('#career-retry')).toBeVisible();
  await expect(page.locator('#career-retry .fa-copy')).toBeVisible();
  await expect(page.locator('#career-jobs')).not.toContainText('fixture timeout');
  await page.route('**/api/trpc/operations.publicCareerPositions?**', route => route.fulfill({
    json: { result: { data: { json: [] } } }, headers: { 'Access-Control-Allow-Origin': '*' }
  }));
  await page.locator('#career-retry').click();
  await expect(page.locator('#career-jobs')).toContainText('در حال حاضر فرصتی باز نیست.');
});
