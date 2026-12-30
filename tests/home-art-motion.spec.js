const { test, expect } = require('@playwright/test');

const paused = {
  orderingEnabled: false,
  orderingMessageEn: 'New ordering is temporarily paused.',
  orderingMessageDari: 'ثبت سفارش جدید موقتاً متوقف است.',
  banner: null,
  incidents: []
};

async function stubPublicApi(page) {
  await page.route('https://afghaneats-api.onrender.com/**', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').pop();
    const data = endpoint === 'platform.publicStatus' ? paused : [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ result: { data: { json: data } } })
    });
  });
}

test('home features Herat food and keeps search available', async ({ page }) => {
  await stubPublicApi(page);
  await page.goto('/');

  await expect(page.locator('.ae-food-orbit-stage .ae-orbit-brand strong')).toHaveText('Afghan Eats');
  await expect(page.locator('.ae-food-orbit-stage .ae-orbit-static-list span')).toHaveCount(8);
  await expect(page.getByRole('heading', {level: 1})).toContainText('near you?');
  await expect(page.locator('.ae-launch-coverage .en-copy')).toHaveText('Starting in Herat, growing across Afghanistan.');
  await expect.poll(()=>page.locator('.ae-orbit-layer[data-orbit-scope=food] .ae-orbit-flight').evaluateAll(imgs=>imgs.filter(i=>i.complete&&i.naturalWidth>0).length)).toBe(8);
  await expect(page.locator('.ae-hero-visual video')).toHaveCount(0);
  await expect(page.locator('.ae-hero-accent')).toHaveCount(0);
  await expect(page.locator('.ae-hero-visual a, .ae-hero-visual figcaption')).toHaveCount(0);
  await expect(page.locator('#aeHomeAreaForm')).toBeVisible();
  await expect(page.locator('#aeHomeSearch')).toBeVisible();
  await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
  await expect(page.locator('#aeOrderingPauseContext')).toContainText('paused');
  await expect(page.locator('#aeOrderingPauseContext')).toContainText(/browse menus/i);

  for (const department of ['groceries', 'health-beauty', 'convenience', 'gifts', 'electronics', 'pet-supplies']) {
    const photo = page.locator(`#departments [data-department="${department}"]`).locator('img');
    await photo.scrollIntoViewIfNeeded();
    await expect(photo).toHaveAttribute('alt', '');
    await expect.poll(() => photo.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  }
  await expect(page.locator('#departments [data-department="alcohol"]')).toHaveCount(0);
});

test('mobile home puts area and search controls first, fits the viewport, and respects reduced motion', async ({ page }) => {
  await stubPublicApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
  await expect(page.locator('#aeOrderingPauseContext')).toContainText('paused');
  await expect(page.locator('.ae-hero-copy h1')).toBeVisible();
  await expect(page.locator('#aeHomeArea')).toBeVisible();
  await expect(page.locator('#aeHomeSearch')).toBeVisible();
  await expect(page.locator('.ae-home-business-link')).toBeVisible();
  await expect(page.locator('.ae-food-orbit-stage .ae-orbit-brand')).toBeVisible();
  await expect(page.locator('.ae-food-orbit-stage .ae-orbit-static-list')).toBeVisible();
  await expect(page.locator('.ae-orbit-layer[data-orbit-scope=food]')).toBeHidden();
  await expect(page.locator('.dish-trail a img').first()).toHaveCSS('opacity','1');
  await expect(page.locator('#aeMarketplaceTabs')).toHaveCount(0);
  expect((await page.locator('#aeHomeSearch').boundingBox()).y).toBeLessThan(844);
  expect((await page.locator('.ae-editorial-category-heading').boundingBox()).y).toBeLessThan(950);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

for (const language of ['en', 'fa']) {
  test(`dish shortcuts fit and use the current search language (${language})`, async ({ page }) => {
    await stubPublicApi(page);
    await page.addInitScript(lang => localStorage.setItem('ae_lang', lang), language);
    await page.goto('/');
    await expect(page.locator('.dish-trail a')).toHaveCount(8);
    for (const width of [320, 390, 768, 1366]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const heading = await page.locator('.herat-table h1').boundingBox();
      const feast = await page.locator('.ae-home-feast').boundingBox();
      expect(heading.x+heading.width<=feast.x||feast.x+feast.width<=heading.x||heading.y+heading.height<=feast.y||feast.y+feast.height<=heading.y).toBeTruthy();
    }
    await page.locator('.dish-trail a').first().focus();
    await page.locator('.dish-trail a').first().press('Enter');
    expect(new URL(page.url()).searchParams.get('q')).toBe(language === 'fa' ? 'کباب' : 'Kebab');
  });
}

test('dish link finds a later category, filters bilingually and recovers a full paused menu', async ({ page }) => {
  const categories = [{ id: 'grill', name: 'Grill' }, { id: 'rice', name: 'Rice' }];
  const items = [
    { id: 'kebab', category_id: 'grill', name: 'Chicken kebab', name_dari: 'کباب مرغ', price: 130 },
    { id: 'rice2', category_id: 'rice', name: 'Palaw', name_dari: 'قابلی', price: 160 }
  ];
  const row = { id: 'finder-restaurant', slug: 'finder-restaurant', name: 'Menu Finder Kitchen',
    city: 'Herat', status: 'active', category_primary: 'Afghan', is_open: true, has_delivery: true,
    listing_mode: 'directory', partnership_status: 'prospect', verification_status: 'public_seeded',
    public_menu_item_count: 2, _categories: categories, _items: items };
  await page.route('https://afghaneats-api.onrender.com/**', route => {
    const path = new URL(route.request().url()).pathname.split('/').pop();
    const data = path === 'platform.publicStatus' ? paused : path === 'restaurants.list' ? [row]
      : path === 'restaurants.getMenu' || path === 'restaurants.getBrowseMenu' ? { items, categories } : [];
    return route.fulfill({ json: { result: { data: { json: data } } }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.goto('/restaurant.html?id=finder-restaurant&dish=rice2');
  const finder = page.locator('.menu-finder input');
  await expect(finder).toHaveValue('Palaw');
  await expect(page.locator('[data-dish-id="rice2"]')).toBeVisible();
  await finder.fill('كباب');
  await expect(page.locator('[data-dish-id="kebab"]')).toBeVisible();
  await finder.fill('no such dish');
  await expect(page.locator('.menu-finder p')).toContainText('No dishes');
  await page.locator('.menu-finder button').click();
  await expect(page.locator('.menu-category-option:visible')).toHaveCount(2);
  await expect(page.locator('.browse-add-btn:visible').first()).toBeVisible();
  await expect(page.locator('.add-btn:not(.browse-add-btn):visible')).toHaveCount(0);
});

test('city context keeps the paused homepage neutral and Dari Mantu finds the English-only item', async ({page}) => {
  await stubPublicApi(page);
  await page.addInitScript(() => localStorage.setItem('ae_lang', 'fa'));
  await page.goto('/');
  await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
  await expect(page.locator('.herat-kicker .fa-copy')).toHaveText('افغان ایتس · برای افغانستان');
  await expect(page.locator('.ae-launch-coverage .fa-copy')).toContainText('فعلاً در هرات فعالیت داریم');
  await expect(page.locator('.herat-table')).not.toContainText('ارسال در سراسر');
  await page.locator('.dish-trail a[data-query-fa="منتو"]').focus();
  await page.locator('.dish-trail a[data-query-fa="منتو"]').press('Enter');
  await expect(page.locator('#search')).toHaveValue('منتو');
  const dish = page.locator('#dishResults a[href*="dish=jumeirah-special-mantu"]');
  await expect(dish).toBeVisible();
  await expect(dish).toContainText('افغانی');
  await dish.click();
  await expect(page.locator('[data-dish-id="jumeirah-special-mantu"]:visible').first()).toBeVisible();
});


test('late city context cannot overwrite paused public homepage menus with an orderable-only list', async ({ page }) => {
  const inCity = {id:'city-browse-kitchen',name:'City Browse Kitchen',name_dari:'آشپزخانه شهر',status:'pending',listing_mode:'directory',partnership_status:'prospect',public_menu_item_count:1,is_open:false,has_delivery:false,has_takeaway:false};
  const outsideCity = {...inCity,id:'outside-city-kitchen',name:'Outside City Kitchen'};
  const city = {city_key:'herat',name_en:'Herat',name_dari:'هرات',ordering_enabled:true};
  for (const file of ['fallback-restaurants.json','public-herat-directory.json','researched-herat-restaurants.json']) {
    await page.route('**/data/'+file, route=>route.fulfill({json:[]}));
  }
  await page.route('https://afghaneats-api.onrender.com/**', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').pop();
    let data = [];
    if (endpoint==='platform.publicStatus') data=paused;
    if (endpoint==='restaurants.list') data=[inCity,outsideCity];
    if (endpoint==='cities.publicCatalog') data=[city];
    if (endpoint==='cities.publicContext') {
      // Production city assignment comes asynchronously, after the catalogue.
      await new Promise(resolve=>setTimeout(resolve,800));
      data={...city,restaurantIds:[inCity.id],areas:[]};
    }
    await route.fulfill({status:200,json:{result:{data:{json:data}}},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/');
  const grid=page.locator('#homeRestaurants');
  await expect(grid.locator('a[href*="city-browse-kitchen"]')).toHaveCount(1);
  // The city interval actually ran and removed the out-of-city candidate.
  await expect(grid.locator('a[href*="outside-city-kitchen"]')).toHaveCount(0);
  await expect(grid.locator('.restaurant-card')).toHaveCount(1);
  await expect(grid).not.toContainText(/No restaurants available yet|No restaurant menus are currently available|در حال حاضر رستورانتی موجود نیست/);
  await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-ordering-available','false');
  await page.getByRole('button',{name:'دری (افغانستان)',exact:true}).click();
  await expect(grid.locator('a[href*="city-browse-kitchen"]')).toHaveCount(1);
  await expect(grid).toContainText('آشپزخانه شهر');
});
