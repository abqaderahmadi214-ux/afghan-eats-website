const { test, expect } = require('@playwright/test');

const restaurant = {
  id: 'browse-test-shah', slug: 'browse-test-shah', name: 'Shah Restaurant', name_dari: 'رستورانت شاه',
  city: 'Herat', address: 'Gulha Circle, Herat', district: 'Gulha', district_dari: 'چهارراه گل‌ها',
  listing_mode: 'directory', status: 'pending', verification_status: 'public_seeded',
  has_delivery: false, has_takeaway: false, public_menu_item_count: 1,
  _items: [{ id: 'browse-test-fingers', name: 'Chicken Fingers', name_dari: 'چکن فینگر', price: 150, is_available: true }]
};

async function usePausedFixture(page, lang) {
  const calls = [];
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.addInitScript(value => localStorage.setItem('ae_lang', value), lang);
  for (const file of ['fallback-restaurants.json', 'public-herat-directory.json', 'researched-herat-restaurants.json']) {
    await page.route('**/data/' + file, route => route.fulfill({ json: [] }));
  }
  await page.route('https://afghaneats-api.onrender.com/**', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    calls.push(endpoint);
    const data = endpoint === 'platform.publicStatus' ? { orderingEnabled: false, banner: null, incidents: [] }
      : endpoint === 'restaurants.list' ? [restaurant]
      : endpoint === 'restaurants.getMenu' || endpoint === 'restaurants.getBrowseMenu' ? { categories: [], items: restaurant._items } : [];
    await route.fulfill({ json: { result: { data: { json: data } } }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  return calls;
}

for (const [lang, width] of [['fa', 320], ['en', 320], ['fa', 390], ['en', 390], ['en', 1280], ['fa', 1280]]) {
  test(`browse-first / ${lang} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const calls = await usePausedFixture(page, lang);
    await page.goto('/restaurants', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
    await expect(page.locator('#aeOrderingPauseContext')).toHaveCount(1);
    expect(await page.locator('#search').evaluate(el => Boolean(el.compareDocumentPosition(document.querySelector('#aeOrderingPauseContext')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await expect(page.locator('#aeAreaDisclosure summary')).toBeVisible();
    await expect(page.locator('#aeLocationArea')).toBeHidden();
    await expect(page.locator('.header .ae-cart')).toBeVisible();
    await expect(page.locator('.header .ae-cart')).not.toHaveAttribute('href', '/checkout');
    await expect(page.locator('#restaurantGrid .restaurant-card').first()).toBeVisible();
    expect(await page.locator('.ae-secondary-quotes').evaluate(el => Boolean(el.compareDocumentPosition(document.querySelector('.ae-listing-footer')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    const delivery=page.locator('details.ae-secondary-quotes');
    await expect(delivery.locator('summary')).toBeVisible();
    await expect(delivery.locator('.mode-tabs')).toBeHidden();
    await delivery.locator('summary').click();
    await expect(delivery.locator('.mode-tabs')).toBeVisible();
    await expect(page.locator('#aeListingAreaNote')).toContainText(lang === 'fa' ? 'در این صفحه سفارش ثبت نمی‌شود' : 'This page does not place orders');
    await delivery.locator('summary').click();
    await expect(delivery.locator('.mode-tabs')).toBeHidden();
    if (width < 600) {
      await expect(page.locator(`.restaurant-sort-label .${lang}-copy`)).toBeVisible();
      const nav = page.locator('body > .mobile-nav');
      await expect(nav).toBeVisible();
      const iconBoxes = await nav.locator('a > svg').evaluateAll(icons => icons.map(icon => {
        const rect = icon.getBoundingClientRect();
        return { width: rect.width, height: rect.height, left: rect.left, right: rect.right };
      }));
      expect(iconBoxes).toHaveLength(4);
      for (const box of iconBoxes) {
        expect(box.width).toBe(20);
        expect(box.height).toBe(20);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(width);
      }
    }
    expect(await page.locator('#search').evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(width < 600 ? 325 : 395);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const card = page.locator('#restaurantGrid .restaurant-card').filter({ has: page.locator('a[href="/restaurant.html?id=browse-test-shah"]') });
    await page.locator('#search').fill(lang === 'fa' ? 'رستورانت شاه' : 'Shah Restaurant');
    await expect(card).toBeVisible();
    await card.locator('.restaurant-card-link').click({ noWaitAfter: true });
    await expect(page.locator('#menuContent')).toContainText(lang === 'fa' ? 'چکن فینگر' : 'Chicken Fingers', { timeout: 20000 });
    const menuText = await page.locator('#menuContent').innerText();
    expect(menuText).toMatch(lang === 'fa' ? /افغانی/ : /؋\s*150/);
    await expect(page.locator('.browse-add-btn').first()).toBeVisible();
    await expect(page.locator('.browse-add-btn').first()).toHaveAttribute('data-preview-id',/.+/);
    expect(calls).not.toContain('orders.place');
  });
}

test('area filters preserve the current search and category without saving a checkout address', async ({ page }) => {
  const calls = await usePausedFixture(page, 'en');
  await page.goto('/restaurants?c=afghan&q=old-search', { waitUntil: 'domcontentloaded' });
  await page.locator('#search').fill('Shah');
  await page.locator('[data-dish-category="kebab"]').first().click();
  await page.locator('#aeAreaDisclosure summary').click();
  await page.locator('#aeLocationArea').fill('Gulha Circle');
  await page.locator('#aeLocationBrowseForm button[type=submit]').click();
  await expect(page).toHaveURL(/area=Gulha\+Circle.*q=Shah.*c=kebab/);
  await expect(page.locator('[data-dish-category="kebab"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#aeLocationBrowseStatus')).toBeVisible();
  await expect(page.locator('#aeLocationBrowseStatus')).toContainText('not delivery-coverage confirmation');
  await page.locator('#search').fill('');
  await page.locator('[data-dish-category=""]').first().click();
  await page.locator('#aeClearLocationBrowseArea').click();
  await expect(page).toHaveURL(/\/restaurants$/);
  expect(await page.evaluate(() => localStorage.getItem('ae_address'))).toBeNull();
  expect(calls).not.toContain('orders.quote');
  expect(calls).not.toContain('orders.place');
});

