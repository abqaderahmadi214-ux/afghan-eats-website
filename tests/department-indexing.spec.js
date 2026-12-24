const { test, expect } = require('@playwright/test');

const slugs = ['groceries', 'health-beauty', 'convenience', 'gifts', 'electronics', 'pet-supplies'];

test('coming-soon department routes stay accessible, noindex follow, and show Coming soon', async ({ page }) => {
  for (const slug of slugs) {
    const response = await page.goto(`/${slug}`);
    expect(response.status(), slug).toBe(200);
    await expect(page.locator('meta[name="robots"]'), slug).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('body'), slug).toContainText('Coming soon');
    await expect(page.locator('body'), slug).toContainText('به‌زودی');
  }
});

test('sitemap omits coming-soon department URLs while keeping public browse pages', async ({ request }) => {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  const xml = await response.text();
  for (const slug of slugs) {
    expect(xml, slug).not.toContain(`https://afghaneats.net/${slug}<`);
  }
  expect(xml).toContain('https://afghaneats.net/restaurants<');
  expect(xml).toContain('https://afghaneats.net/organizations/<');
});
