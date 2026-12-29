const { test, expect } = require('@playwright/test');

const departmentPaths = [
  '/restaurants',
  '/groceries',
  '/health-beauty',
  '/convenience',
  '/gifts',
  '/electronics',
  '/pet-supplies',
];

const comingSoon = ['groceries', 'health-beauty', 'convenience', 'gifts', 'electronics', 'pet-supplies'];

test('photo peer navigation presents seven first-level departments and keeps six closed', async ({ page }) => {
  await page.goto('/groceries');
  const nav = page.locator('.department-peer-nav');
  await expect(nav).toBeVisible();
  await expect(nav.locator('a')).toHaveCount(7);
  await expect(nav).toHaveAttribute('aria-label', 'Marketplace departments');
  const actualDepartmentPaths = await nav.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(actualDepartmentPaths).toEqual(departmentPaths);
  await expect(nav.locator('a[href="/groceries"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#aeMarketplaceTabs')).toHaveCount(0);
  await expect(nav.locator('a img')).toHaveCount(7);

  for (const slug of comingSoon) {
    await expect(nav.locator(`a[href="/${slug}"] .department-peer-status .en-copy`)).toHaveText('Coming soon');
  }
  await expect(nav.locator('a[href="/restaurants"] .department-peer-status .en-copy')).toHaveText('Browse menus');
  await expect(nav.locator('a[href*="alcohol"]')).toHaveCount(0);
});

test('mobile marketplace rail scrolls to every peer department', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/groceries');
  const track = page.locator('.department-peer-row');
  await expect(track).toHaveCSS('overflow-x', 'auto');
  const widths = await track.evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }));
  expect(widths.scroll).toBeGreaterThan(widths.client);
  await track.evaluate(element => { element.scrollLeft = element.scrollWidth; });
  await expect.poll(() => track.locator('a').last().evaluate(element => {
    const right = element.getBoundingClientRect().right;
    const edge = element.parentElement.getBoundingClientRect().right;
    return right <= edge + 1;
  })).toBe(true);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/groceries');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('desktop department photo rail shows all seven peer choices without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/groceries');
  const track = page.locator('.department-peer-row');
  await expect(track.locator('a')).toHaveCount(7);
  const widths = await track.evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
});

test('department tabs mark their own page and remain navigable', async ({ page }) => {
  for (const route of ['/groceries', '/health-beauty', '/convenience', '/gifts', '/electronics', '/pet-supplies']) {
    await page.goto(route);
    await expect(page.locator('.department-peer-nav a[aria-current="page"]')).toHaveAttribute('href', route);
  }
  await page.locator('.department-peer-nav a[href="/health-beauty"]').click();
  await expect(page).toHaveURL(/\/health-beauty$/);
});

test('language switch shows both flags, full language names and selected state', async ({ page }) => {
  await page.goto('/groceries');
  const group = page.locator('.ae-language-switch');
  const en = group.getByRole('button', {name:'English', exact:true});
  const fa = group.getByRole('button', {name:'دری (افغانستان)'});
  await expect(en).toBeVisible();
  await expect(fa).toBeVisible();
  await expect(en).toHaveAttribute('aria-pressed','true');
  await expect(fa).toHaveAttribute('aria-pressed','false');
  await expect(en.locator('.ae-language-flag')).toBeVisible();
  await expect(fa.locator('.ae-language-flag')).toBeVisible();
  await expect(en).toHaveText('English');
  await expect(fa).toHaveText('دری');
  await fa.click();
  await expect(page.locator('html')).toHaveAttribute('lang','fa');
  await expect(fa).toHaveAttribute('aria-pressed','true');
  await expect(en).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('.department-peer-nav')).toHaveAttribute('aria-label','بخش‌های فروشگاه');
  await en.click();
  await expect(page.locator('html')).toHaveAttribute('lang','en');
});
