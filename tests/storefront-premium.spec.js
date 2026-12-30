const { test, expect } = require('@playwright/test');

async function expectLanguageSelector(page, language) {
  const group = page.locator('.ae-language-switch');
  const english = group.getByRole('button', { name: 'English', exact: true });
  const dari = group.getByRole('button', { name: 'دری (افغانستان)', exact: true });
  await expect(group).toHaveCount(1);
  await expect(group.getByRole('button')).toHaveCount(2);
  await expect(page.locator('button.lang')).toHaveCount(0);
  await expect(english).toBeVisible();
  await expect(dari).toBeVisible();
  await expect(english).toHaveText('English');
  await expect(dari).toHaveText('دری');
  await expect(english).toHaveAttribute('aria-pressed', String(language === 'en'));
  await expect(dari).toHaveAttribute('aria-pressed', String(language === 'fa'));
  await expect(english.locator('svg.ae-language-flag')).toHaveCount(1);
  await expect(dari.locator('svg.ae-language-flag')).toHaveCount(1);
  return { english, dari };
}


async function stubPausedStatus(page) {
  await page.route('https://afghaneats-api.onrender.com/**', async route => {
    const path = new URL(route.request().url()).pathname.split('/').at(-1);
    const data = path === 'platform.publicStatus'
      ? {
          orderingEnabled: false,
          orderingMessageEn: 'New ordering is temporarily paused. Please try again later.',
          orderingMessageDari: 'ثبت سفارش جدید موقتاً متوقف است.',
          banner: null,
          incidents: []
        }
      : ['restaurants.list','restaurants.listBrowsePreviews'].includes(path) ? [] : {};
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ result: { data: { json: data } } })
    });
  });
}

test('premium home is search-first, keeps peer department choices, and switches language', async ({ page }) => {
  await stubPausedStatus(page);
  await page.goto('/');

  await expect(page.locator('#aeHomeAreaForm')).toBeVisible();
  await expect(page.locator('#aeHomeArea')).toHaveAttribute('name', 'area');
  await expect(page.locator('#aeHomeSearch')).toBeVisible();
  await expect(page.locator('#aeHomeSearch')).toHaveAttribute('name', 'q');
  await expect(page.locator('.ae-home-business')).toHaveCount(1);
  await expect(page.locator('.ae-home-business-link[href="/organizations/"]')).toBeVisible();
  await expect(page.locator('#homeRestaurants')).toHaveCount(0);
  await expect(page.locator('#aeAllRestaurants')).toHaveAttribute('href','/restaurants');
  await expect(page.locator('.ae-value-strip')).toHaveCount(0);
  await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
  await expect(page.locator('#aeOrderingPauseContext')).toContainText(/new orders are temporarily paused/i);
  await expect(page.locator('#aeOrderingPauseContext')).toContainText(/browse menus/i);
  await expect(page.locator('.ae-cart')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.ae-order-box')).toHaveCount(0);
  await expectLanguageSelector(page, 'en');

  const departments = page.locator('#departments');
  await expect(departments).toBeVisible();
  const departmentKeys = await departments.locator('[data-department]').evaluateAll(cards => cards.map(card => card.dataset.department));
  expect(departmentKeys).toEqual(['restaurants', 'groceries', 'health-beauty', 'convenience', 'gifts', 'electronics', 'pet-supplies']);
  await expect(departments.locator('[data-department="alcohol"]')).toHaveCount(0);
  await expect(departments.locator('[data-department="restaurants"]')).toContainText('Browse menus');
  for (const key of ['groceries', 'health-beauty', 'convenience', 'gifts', 'electronics', 'pet-supplies']) {
    await expect(departments.locator(`[data-department="${key}"]`)).toContainText('Coming soon');
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#aeHomeAreaForm')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('ae_lang', 'fa'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#aeHomeAreaForm label .fa-copy')).toContainText('انتخاب ناحیه یا نشانی نزدیک');
  await expectLanguageSelector(page, 'fa');
  await expect(page.getByRole('navigation', { name: 'بخش‌های فروشگاه' })).toBeVisible();
  await expect(departments.locator('[data-department="restaurants"]')).toContainText('رستورانت‌ها');
  const comingSoonDari = [
    ['groceries', 'مواد خوراکی'], ['health-beauty', 'صحت و زیبایی'], ['convenience', 'ضروریات روزانه'],
    ['gifts', 'هدایا'], ['electronics', 'لوازم الکترونیکی'], ['pet-supplies', 'لوازم حیوانات خانگی']
  ];
  for (const [key, label] of comingSoonDari) {
    const tile = departments.locator(`[data-department="${key}"]`);
    await expect(tile).toContainText(label);
    await expect(tile).toContainText('به‌زودی');
  }

  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, `no horizontal overflow at ${width}px`).toBeLessThanOrEqual(width);
  }

  await page.locator('.ae-language-switch').getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expectLanguageSelector(page, 'en');
});

test('shopping routes show the target language and keep accessible toggle names', async ({ page }) => {
  await stubPausedStatus(page);
  for (const route of ['/', '/restaurants', '/restaurant']) {
    await page.goto(route);
    const { english, dari } = await expectLanguageSelector(page, 'en');
    await expect.poll(() => english.evaluate(element => getComputedStyle(element).fontSize)).not.toBe('0px');
    await expect.poll(() => dari.evaluate(element => getComputedStyle(element).fontSize)).not.toBe('0px');
    const routeBefore = new URL(page.url());
    await dari.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expectLanguageSelector(page, 'fa');
    expect(new URL(page.url()).pathname).toEqual(routeBefore.pathname);
    expect(new URL(page.url()).search).toEqual(routeBefore.search);

    await english.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expectLanguageSelector(page, 'en');
    expect(new URL(page.url()).pathname).toEqual(routeBefore.pathname);
    expect(new URL(page.url()).search).toEqual(routeBefore.search);
  }
});

test('homepage area CTA hover feedback respects reduced-motion settings', async ({ page }) => {
  await page.route('https://afghaneats-api.onrender.com/**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ result: { data: { json: {} } } })
  }));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');

  const department = page.locator('.ae-department-tile').first();
  const photo = department.locator('img');
  await expect(department).toBeVisible();
  // The approved new storefront intentionally does not expose a department
  // card until its product image has arrived. Finish the real scroll journey
  // before checking hover; keep the original hover/reduced-motion assertions.
  const orbit=page.locator('.ae-department-orbit-stage');
  const landing=await photo.evaluate(el=>el.getBoundingClientRect().top+scrollY-Math.min(215,innerHeight*.28)+40);
  await page.evaluate(y=>scrollTo(0,y),landing);
  await expect(orbit).toHaveAttribute('data-ae-motion','landed');
  await department.hover();
  await expect.poll(() => photo.evaluate(el => getComputedStyle(el).transform)).not.toBe('none');
  const areaButton = page.locator('#aeHomeAreaSubmit');
  await areaButton.hover();
  await expect.poll(() => areaButton.evaluate(el => getComputedStyle(el).transform)).not.toBe('none');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => photo.evaluate(el => getComputedStyle(el).transform)).toBe('none');
  await expect.poll(() => areaButton.evaluate(el => getComputedStyle(el).transform)).toBe('none');
  await expect.poll(() => photo.evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
  await expect.poll(() => areaButton.evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
});
