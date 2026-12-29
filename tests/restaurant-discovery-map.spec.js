const { test, expect } = require('@playwright/test');

const API = 'https://afghaneats-api.onrender.com';
const osm = {
  license: 'https://opendatacommons.org/licenses/odbl/1-0/',
  data: [
    { source_url: 'https://www.openstreetmap.org/node/1111', independent_data: { name: 'Open Kitchen', nameDari: 'آشپزخانه باز', lat: 34.3501, lng: 62.1991 } },
    { source_url: 'https://www.openstreetmap.org/way/2222', independent_data: { name: 'Open Café', lat: 34.3591, lng: 62.2111 } },
    { source_url: 'https://www.openstreetmap.org/node/3333', independent_data: { name: 'Outside area', lat: 31.1, lng: 63.2 } },
    { source_url: 'https://maps.google.com/fake', independent_data: { name: 'Unlicensed entry', lat: 34.35, lng: 62.2 } }
  ]
};
async function setup(page, { failTiles = false, failOsm = false } = {}) {
  let tiles = 0, osmReads = 0, google = 0;
  await page.route(API + '/**', route => {
    const { pathname } = new URL(route.request().url());
    let data = [];
    if (pathname.endsWith('/platform.publicStatus')) data = { orderingEnabled: false };
    if (pathname.endsWith('/restaurantDiscoveryAgent.osmSources')) {
      osmReads++;
      if (failOsm) return route.fulfill({ status: 503, json: {} });
      data = osm;
    }
    return route.fulfill({ json: { result: { data: { json: data } } } });
  });
  await page.route('https://tile.openstreetmap.org/**', route => {
    tiles++;
    if (failTiles) return route.abort();
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#dbecda"/><path d="M0 180L256 30M0 38l256 70" stroke="#fff" stroke-width="12"/></svg>' });
  });
  await page.route('https://maps.googleapis.com/maps/api/js**', route => { google++; return route.abort(); });
  // The production data intentionally does not assert independent provenance.
  // Flag exactly one known directory fixture, and leave the identical policy for the rest.
  await page.route('**/data/public-herat-directory.json', async route => {
    const response = await route.fetch();
    const data = await response.json();
    const item = data.find(x => (x.restaurant || x).id === '50-50-restaurant');
    (item.restaurant || item).location.coordinate_provenance = 'owner_supplied';
    return route.fulfill({ json: data });
  });
  await page.goto('/restaurants');
  await expect(page.locator('#restaurantGrid')).not.toHaveAttribute('aria-busy', 'true');
  return () => ({ tiles, osmReads, google });
}

test('map is lazy, uses only licensed and eligible pins, and follows restaurant filters', async ({ page }) => {
  const usage = await setup(page);
  expect(usage()).toEqual({ tiles: 0, osmReads: 0, google: 0 });
  // The home Pizza category route should preserve exactly the same published matches in Map.
  await page.goto('/restaurants?q=Pizza');
  await expect(page.locator('#restaurantGrid a[href="/restaurant.html?id=50-50-restaurant"]')).toBeVisible();
  const listUrls = await page.locator('#restaurantGrid a.restaurant-card-link').evaluateAll(links => links.map(a => new URL(a.href).searchParams.get('id')).sort());
  expect(listUrls.length).toBeGreaterThan(0);
  expect(usage()).toEqual({ tiles: 0, osmReads: 0, google: 0 });
  await page.locator('[data-restaurant-view="map"]').click();
  await expect.poll(() => page.locator('.ae-afghan-map-rows a[href*="restaurant.html?id="]').evaluateAll(links => links.map(a => new URL(a.href).searchParams.get('id')).sort())).toEqual(listUrls);
  await expect(page.locator('.ae-afghan-map-rows [data-map-route]')).toHaveCount(1);
  await expect(page.locator('.ae-map-pins [data-map-pin="50-50-restaurant"]')).toBeVisible();
  await expect(page.locator('.ae-map-pins .ae-osm-pin')).toHaveCount(2);
  expect(usage().google).toBe(0);
  expect(usage().tiles).toBeGreaterThan(0);
  expect(usage().osmReads).toBe(1);
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
  await expect(page.locator('.ae-osm-discoveries')).not.toContainText('Unlicensed entry');
  await expect(page.locator('.ae-osm-discoveries a[href*="restaurant.html"]')).toHaveCount(0);
  await page.locator('[data-map-route="50-50-restaurant"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ae-map-details').getByRole('link', { name: 'View menu' })).toHaveAttribute('href', '/restaurant.html?id=50-50-restaurant');
  await expect(page.locator('.ae-map-details').getByRole('link', { name: 'Directions in Google Maps' })).toHaveAttribute('href', /google.com\/maps\/dir/);
  await page.locator('#search').fill('no-restaurant-fixture-match-2349');
  await expect(page.locator('.ae-afghan-map-rows .restaurant-map-list-item')).toHaveCount(0);
  await expect(page.locator('.ae-map-pins [data-map-pin="50-50-restaurant"]')).toHaveCount(0);
  await expect(page.locator('.ae-osm-discoveries')).toContainText('separate from the filters above');
  await page.getByRole('checkbox', { name: 'Show OpenStreetMap discoveries' }).uncheck();
  await expect(page.locator('.ae-map-pins [data-map-pin]')).toHaveCount(0);
  await expect(page.locator('#restaurantDiscoveryMapStatus')).toContainText('No verified locations');
  await page.locator('[data-restaurant-view="list"]').click();
  await expect(page.locator('#restaurantDiscoveryMapView')).toBeHidden();
  await expect(page.locator('#restaurantGrid')).toBeVisible();
});

test('Dari mobile keeps accessible menus and external discovery when both map services fail', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.addInitScript(() => localStorage.setItem('ae_lang', 'fa'));
  const usage = await setup(page, { failTiles: true, failOsm: true });
  await page.locator('[data-restaurant-view="map"]').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.ae-osm-discoveries')).toContainText('موقعیت‌های نقشه بارگذاری نشد');
  await expect(page.locator('#restaurantDiscoveryMapStatus')).toContainText('نقشهٔ سرک‌ها کامل نشد');
  await expect(page.locator('.ae-afghan-map-rows a[href="/restaurant.html?id=50-50-restaurant"]')).toBeVisible();
  await expect(page.locator('.ae-map-more a')).toHaveAttribute('href', /www.google.com\/maps\/search/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  await page.locator('#search').fill('پیتزا');
  await expect(page.locator('.ae-afghan-map-rows a[href="/restaurant.html?id=50-50-restaurant"]')).toBeVisible();
  await page.locator('#search').fill('هیچ نتیجه آزمایشی ۴۵۶۷');
  await expect(page.locator('.ae-afghan-map-rows .restaurant-map-list-item')).toHaveCount(0);
  await expect(page.locator('.ae-map-pins [data-map-pin]')).toHaveCount(0);
  expect(usage().google).toBe(0);
});
