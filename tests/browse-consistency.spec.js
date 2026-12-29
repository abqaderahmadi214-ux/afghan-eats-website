const { test, expect } = require('@playwright/test');

const paused = {
  orderingEnabled: false,
  orderingMessageEn: 'New ordering is temporarily paused.',
  orderingMessageDari: 'ثبت سفارش جدید موقتاً متوقف است.',
  banner: null,
  incidents: []
};

function trpc(data) {
  return JSON.stringify({ result: { data: { json: data } } });
}

async function stubEmptyStaticData(page) {
  for (const file of ['fallback-restaurants.json', 'public-herat-directory.json', 'researched-herat-restaurants.json']) {
    await page.route(`**/data/${file}`, route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  }
}

async function stubApi(page, { restaurants = [], menu = { categories: [], items: [] }, menus = {}, dishes = null } = {}) {
  await page.route('https://afghaneats-api.onrender.com/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/api/dishes')) {
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ dishes: dishes || [] }) });
      return;
    }
    const endpoint = url.pathname.split('/').at(-1);
    let data = {};
    if (endpoint === 'platform.publicStatus') data = paused;
    else if (endpoint === 'restaurants.list') data = restaurants;
    else if (endpoint === 'restaurants.getMenu' || endpoint === 'restaurants.getBrowseMenu') {
      const input = JSON.parse(url.searchParams.get('input') || '{"json":{}}').json || {};
      data = menus[input.restaurantId] || menu;
    }
    else if (endpoint === 'restaurants.listBrowsePreviews') data = [];
    else if (endpoint === 'merchant.publicAvailabilityBatch') data = [];
    else if (endpoint === 'orders.quote') data = { restaurantId: '', fulfillment: 'delivery', deliveryFee: 60, minimumOrder: 0, etaMin: 25, etaMax: 40, source: 'test' };
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: trpc(data) });
  });
}

function activeRestaurant(id, name, address, district) {
  return {
    id,
    slug: id,
    name,
    name_dari: name,
    address,
    district,
    city: 'Herat',
    status: 'active',
    is_open: true,
    has_delivery: true,
    has_takeaway: true,
    listing_mode: 'orderable',
    verification_status: 'public_seeded',
    partnership_status: 'prospect',
    public_menu_item_count: 1,
    _categories: [{ id: 'main', name: 'Main dishes' }],
    _items: [{ id: `${id}-item`, name: 'House dish', price: 150, is_available: true }]
  };
}

test('featured shelf follows the active area filter and names the area', async ({ page }) => {
  const rows = [
    activeRestaurant('mustofiat-kebab', 'Mustofiat Kebab House', 'Mustofiat, Herat', 'Mustofiat'),
    activeRestaurant('mustofiat-grill', 'Mustofiat Grill', 'Mustofiat, Herat', 'Mustofiat'),
    activeRestaurant('mustofiat-bakery', 'Mustofiat Bakery', 'Mustofiat, Herat', 'Mustofiat'),
    activeRestaurant('mustofiat-tea', 'Mustofiat Tea House', 'Mustofiat, Herat', 'Mustofiat'),
    activeRestaurant('gulha-kitchen', 'Gulha Kitchen', 'Gulha Circle, Herat', 'Gulha'),
    activeRestaurant('mokhaberat-kitchen', 'Mokhaberat Kitchen', 'Mokhaberat Road, Herat', 'Mokhaberat')
  ];
  await stubEmptyStaticData(page);
  await stubApi(page, { restaurants: rows });
  await page.goto('/restaurants?area=Mustofiat');

  const shelf = page.locator('.ae-featured-shelf');
  await expect(shelf).toBeVisible();
  await expect(page.locator('#aeFeaturedShelfTitle')).toContainText('Featured in Mustofiat');
  await expect(shelf.locator('.restaurant-card')).toHaveCount(4);
  await expect(shelf.locator('.restaurant-card').filter({ hasText: 'Gulha Kitchen' })).toHaveCount(0);
  await expect(shelf.locator('.restaurant-card').filter({ hasText: 'Mokhaberat Kitchen' })).toHaveCount(0);
  await expect(page.locator('#restaurantGrid .restaurant-card')).toHaveCount(4);
});

test('dish search discloses the full result count and loads more dishes', async ({ page }) => {
  const listing = {
    id: 'dish-search-kitchen',
    slug: 'dish-search-kitchen',
    name: 'Dish Search Kitchen',
    name_dari: 'آشپزخانه جستجوی غذا',
    address: 'Gulha Circle, Herat',
    district: 'Gulha',
    city: 'Herat',
    status: 'pending',
    is_open: false,
    has_delivery: false,
    has_takeaway: false,
    listing_mode: 'directory',
    verification_status: 'public_seeded',
    partnership_status: 'prospect',
    public_menu_item_count: 15,
    _items: Array.from({ length: 15 }, (_, index) => ({ id: `local-item-${index + 1}`, name: `Kebab ${index + 1}`, price: 100 + index, is_available: true }))
  };
  const dishes = Array.from({ length: 15 }, (_, index) => ({
    id: `dish-${index + 1}`,
    name: `Kebab ${index + 1}`,
    restaurantId: listing.id,
    restaurantName: listing.name,
    price: 100 + index
  }));
  await stubEmptyStaticData(page);
  await stubApi(page, { restaurants: [listing], dishes });
  await page.goto('/restaurants');
  await page.locator('#search').fill('Kebab');

  const summary = page.locator('.dish-search-summary');
  await expect(summary).toContainText('Showing 12 of 15 matching dishes');
  await expect(page.locator('#dishResults .smart-card')).toHaveCount(12);
  await page.locator('[data-dish-load-more]').click();
  await expect(summary).toContainText('Showing 15 of 15 matching dishes');
  await expect(page.locator('#dishResults .smart-card')).toHaveCount(15);
  await expect(page.locator('[data-dish-load-more]')).toHaveCount(0);
});

test('partner, onboarding and organization pages state what remains available during the pause', async ({ page }) => {
  await stubApi(page);
  await page.goto('/partner');
  await expect(page.locator('.flow-status')).toBeVisible();
  await expect(page.locator('.flow-status')).toContainText('Consumer orders and delivery are paused in Herat.');
  await expect(page.locator('.flow-status')).toContainText('Applications, onboarding review and approved partner access remain open.');
  await expect(page.locator('.flow-status')).toContainText('درخواست همکاری رستورانت‌ها');

  await page.goto('/partner-onboarding');
  await expect(page.locator('.flow-status')).toBeVisible();
  await expect(page.locator('.flow-status')).toContainText('Applications, onboarding review and approved partner access remain open.');
  await expect(page.locator('.flow-status')).toContainText('Live orders resume only when ordering reopens.');
  await expect(page.locator('.flow-status')).toContainText('سفارش‌گیری و تحویل مشتریان موقتاً متوقف است.');

  await page.goto('/organizations/index.html');
  await expect(page.locator('.flow-status')).toBeVisible();
  await expect(page.locator('.flow-status')).toContainText('RFQ intake stays open by email.');
  await expect(page.locator('.flow-status')).toContainText('Consumer orders and delivery are paused; program delivery requires resumed ordering and confirmed capacity.');
  await expect(page.locator('.flow-status')).toContainText('دریافت درخواست نرخ از طریق ایمیل باز است.');
  await expect(page.locator('a[href="mailto:support@afghaneats.net"]').first()).toBeVisible();
});

test('confirmed dish details render only for restaurant-confirmed items and prices show their check status', async ({ page }) => {
  const baseItem = {
    id: 'signature',
    category_id: 'main',
    name: 'Signature Kebab',
    name_dari: 'کباب ویژه',
    description: 'Charcoal-grilled lamb kebab',
    description_dari: 'کباب گوشت بره روی ذغال',
    portion_sizes: 'Serves 2',
    included_sides: 'Bread and chutney',
    included_sides_dari: 'نان و چتنی',
    ingredients: 'Lamb, salt, spices',
    ingredients_dari: 'گوشت بره، نمک، ادویه',
    allergens: 'Gluten in bread',
    allergens_dari: 'گلوتن در نان',
    price: 320,
    is_available: true
  };
  const menu = { categories: [{ id: 'main', name: 'Main dishes', name_dari: 'غذاهای اصلی' }], items: [baseItem] };
  const confirmed = {
    ...activeRestaurant('confirmed-kitchen', 'Confirmed Kitchen', 'Gulha Circle, Herat', 'Gulha'),
    verification_status: 'owner_confirmed',
    partnership_status: 'active_partner',
    public_menu_checked_at: '2026-12-01',
    _items: [{ ...baseItem, price_verified: true, price_checked_at: '2026-12-01' }]
  };
  const unconfirmed = {
    ...activeRestaurant('unconfirmed-kitchen', 'Unconfirmed Kitchen', 'Gulha Circle, Herat', 'Gulha'),
    verification_status: 'public_seeded',
    partnership_status: 'prospect',
    source_checked_at: '2026-09-06',
    _items: [baseItem]
  };
  const confirmedMenu = { ...menu, items: [{ ...baseItem, price_verified: true, price_checked_at: '2026-12-01' }] };
  const unconfirmedMenu = { ...menu, items: [baseItem] };
  await stubEmptyStaticData(page);
  await stubApi(page, {
    restaurants: [confirmed, unconfirmed],
    menus: { 'confirmed-kitchen': confirmedMenu, 'unconfirmed-kitchen': unconfirmedMenu }
  });

  await page.goto('/restaurant.html?id=confirmed-kitchen');
  await expect(page.locator('.price-confirmation')).toHaveCount(0);
  await expect(page.locator('#menuContent')).not.toContainText('Price confirmed by restaurant');
  await expect(page.locator('#menuContent')).not.toContainText('Price checked');
  await expect(page.locator('.dish-confirmed-details')).toContainText('Confirmed by restaurant');
  await expect(page.locator('.dish-confirmed-details')).toContainText('Portion');
  await expect(page.locator('.dish-confirmed-details')).toContainText('Included sides');
  await expect(page.locator('.dish-confirmed-details')).toContainText('Ingredients');
  await expect(page.locator('.dish-confirmed-details')).toContainText('Allergens');

  await page.goto('/restaurant.html?id=unconfirmed-kitchen');
  await expect(page.locator('.price-confirmation')).toHaveCount(0);
  await expect(page.locator('#menuContent')).not.toContainText('Reference price');
  await expect(page.locator('#menuContent')).not.toContainText('Price checked');
  await expect(page.locator('.dish-confirmed-details')).toHaveCount(0);
  await expect(page.locator('#menuContent')).not.toContainText('Included sides');
  await expect(page.locator('#menuContent')).not.toContainText('Allergens');
});
