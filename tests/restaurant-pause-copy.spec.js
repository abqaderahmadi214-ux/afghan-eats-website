const { test, expect } = require('@playwright/test');

const restaurant = {
  id: 'shah-restaurant-herat',
  name: 'Shah Restaurant Herat',
  name_dari: 'رستورانت شاه هرات',
  description: 'Afghan food',
  description_dari: 'غذای افغانی',
  cuisine_tags: ['Afghan'],
  category_primary: 'Afghan',
  address: 'Herat',
  city: 'Herat',
  phone: '+93700000000',
  has_delivery: true,
  has_takeaway: true,
  delivery_time_min: 25,
  delivery_time_max: 40,
  delivery_fee_min: 50,
  min_order_amount: 0,
  status: 'active',
  is_open: true,
  rating: 4.8,
  total_reviews: 12,
  verification_status: 'owner_confirmed'
};
const menu = {
  categories: [{ id: 'main', name: 'Main dishes', name_dari: 'غذاهای اصلی' }],
  items: [{ id: 'kebab', category_id: 'main', name: 'Kebab', name_dari: 'کباب', description: 'Fresh kebab', price: 250, is_available: true }]
};
const pausedStatus = {
  orderingEnabled: false,
  orderingMessageEn: 'New ordering is temporarily paused. Please try again later.',
  orderingMessageDari: 'ثبت سفارش جدید موقتاً متوقف است.',
  banner: null,
  incidents: []
};
const openAvailability = {
  restaurantId: restaurant.id,
  acceptingNow: true,
  acceptingScheduled: true,
  operationMode: 'normal',
  reason: null
};
const trpc = data => JSON.stringify({ result: { data: { json: data } } });

async function expectNoOrderPrompts(page) {
  await expect(page.locator('.cart-order-actions, #waOrderBtn, .group-order, #startLiveGroupOrder, #mobileBasketBar, .safety-note')).toHaveCount(0);
  const pageText = await page.locator('body').innerText();
  for (const prompt of ['Go to checkout', 'Order on WhatsApp', 'Share basket link', 'Ordering together?', 'Start live group order', 'View basket']) {
    expect(pageText).not.toContain(prompt);
  }
}

test('global ordering pause replaces only positive restaurant status copy and restores it when resumed', async ({ page }) => {
  await page.route('https://afghaneats-api.onrender.com/api/trpc/**', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    let data = [];
    if (endpoint === 'platform.publicStatus') data = pausedStatus;
    else if (endpoint === 'restaurants.list') data = [restaurant];
    else if (endpoint === 'restaurants.getMenu') data = menu;
    else if (endpoint === 'merchant.publicAvailabilityBatch') data = [openAvailability];
    await route.fulfill({ status: 200, contentType: 'application/json', body: trpc(data) });
  });

  await page.goto('/restaurant.html?id=shah-restaurant-herat');
  const merchantBanner = page.locator('#aeMerchantBanner');
  const merchantState = page.locator('#aeMerchantBanner .ae-merchant-banner');
  const pauseNotice = page.locator('#aeOrderingPauseContext');
  await expect(pauseNotice).toContainText('New orders are temporarily paused site-wide. A restaurant being open does not mean Afghan Eats is accepting orders');
  await expect(pauseNotice).not.toContainText('ثبت سفارش جدید در سراسر سایت موقتاً متوقف است.');
  await expect(page.locator('#aePlatformStatus')).toHaveCount(0);
  await expect(merchantBanner).toBeHidden();
  await expect(page.locator('.cart-panel')).toBeHidden();
  await expect(page.locator('.store-badges .status-pill')).toHaveText(['Confirmed partner']);
  await expect(page.locator('.menu-item .add-btn')).toHaveCount(1);
  await expect(page.locator('.menu-item .add-btn')).toBeVisible();
  await expect(page.locator('.menu-item .browse-add-btn')).toHaveAttribute('aria-disabled','true');
  await expectNoOrderPrompts(page);
  await expect(page.locator('.browse-only-notice')).toHaveCount(0);
  await expect(page.locator('.price-confirmation')).toHaveCount(0);
  await expect(page.locator('#menuContent')).not.toContainText('Reference price');
  expect(await page.evaluate(() => window.currentRestaurant?._availability?.acceptingNow)).not.toBe(true);
  expect(await page.evaluate(() => window.currentRestaurant?.is_open)).toBe(true);

  await page.evaluate(() => renderPublicStatus({ orderingEnabled: true, banner: null, incidents: [] }));
  await expect(merchantBanner).toContainText('Open now');
  await expect(merchantBanner).toContainText('Accepting orders normally.');
  await expect(merchantState).toHaveClass(/open/);
  await expect(page.locator('.menu-item .add-btn')).toBeEnabled();
  await expect(page.locator('.store-badges .status-pill')).toHaveText('Open');
  await expect(page.locator('.cart-order-actions, #waOrderBtn, .group-order, #mobileBasketBar')).toHaveCount(4);
  await expect(page.locator('.cart-order-actions a[data-i18n="checkout"]')).toHaveText('Go to checkout');

  await page.evaluate(() => localStorage.setItem('ae_lang', 'fa'));
  await page.reload();
  await expect(pauseNotice).toContainText('ثبت سفارش جدید در سراسر سایت موقتاً متوقف است. باز بودن رستورانت به معنی پذیرش سفارش از سوی افغان ایتس نیست — می‌توانید منوها را ببینید.');
  await expect(pauseNotice).not.toContainText('New orders are temporarily paused site-wide.');
  await expect(merchantBanner).toBeHidden();
  await expect(page.locator('.store-meta-line')).toHaveCount(0);
  await expect(page.locator('.store-badges .status-pill')).toHaveText(['همکار تأییدشده']);
});

test('a failed status check can be retried without losing the saved basket or posting orders', async ({ page }) => {
  let statusAvailable = false;
  const orderRequests = [];
  await page.setViewportSize({ width: 390, height: 844 });
  const saved = [{ id: 'kebab', restaurantId: restaurant.id, restaurantName: restaurant.name, name: 'Kebab', qty: 2, price: 250 }];
  await page.addInitScript(items => localStorage.setItem('ae_cart', JSON.stringify(items)), saved);
  await page.route('https://afghaneats-api.onrender.com/api/trpc/**', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    if (endpoint.startsWith('orders.place')) orderRequests.push(endpoint);
    if (endpoint === 'platform.publicStatus' && !statusAvailable) return route.fulfill({ status: 503, body: '{}' });
    const response = {
      'platform.publicStatus': { orderingEnabled: true },
      'restaurants.list': [restaurant],
      'restaurants.getMenu': menu,
      'merchant.publicAvailabilityBatch': [openAvailability]
    };
    return route.fulfill({ json: { result: { data: { json: response[endpoint] || [] } } } });
  });
  await page.goto('/restaurant.html?id=shah-restaurant-herat');
  const notice = page.locator('#aeOrderingPauseContext');
  await expect(notice).toContainText('Ordering availability could not be confirmed');
  await expect(page.locator('.menu-item')).toContainText('Kebab');
  await expectNoOrderPrompts(page);
  await expect(page.locator('.menu-item .add-btn')).toBeVisible();
  await expect(page.locator('.menu-item .add-btn')).toBeDisabled();
  statusAvailable = true;
  await notice.getByRole('button', { name: 'Retry' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.locator('.menu-item .add-btn')).toBeEnabled();
  // Exercise the catalog renderer as the first renderer for this basket panel.
  await page.evaluate(() => {
    document.querySelector('.cart-panel').removeAttribute('data-has-items');
    catRenderCart();
  });
  await page.evaluate(() => renderPublicStatus({ orderingEnabled: false }));
  await expect(notice).toContainText('New orders are temporarily paused site-wide');
  await expectNoOrderPrompts(page);
  await expect(page.locator('.saved-basket-note')).toBeVisible();
  await expect(page.locator('#cartItems')).toContainText('Kebab');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ae_cart')))).toEqual(saved);
  expect(orderRequests).toEqual([]);
});

test('WhatsApp, shared-basket and live group-order actions remain blocked until ordering explicitly resumes', async ({ page }) => {
  const groupCalls = [];
  const sharedBasket = encodeURIComponent(Buffer.from(JSON.stringify({ restaurantId: restaurant.id, items: [{ id: 'kebab', qty: 1 }] }), 'utf8').toString('base64'));
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.addInitScript(() => localStorage.setItem('ae_cart', '[]'));
  await page.route('https://afghaneats-api.onrender.com/api/trpc/**', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    if (endpoint.startsWith('groupOrder.')) groupCalls.push(endpoint);
    const response = {
      'platform.publicStatus': pausedStatus,
      'restaurants.list': [restaurant],
      'restaurants.getMenu': menu,
      'merchant.publicAvailabilityBatch': [openAvailability],
      'groupOrder.create': { sessionId: 'group-test', inviteToken: 'invite-test', hostToken: 'host-test', memberId: 'member-test', memberToken: 'member-token' },
      'groupOrder.addItem': { success: true },
      'groupOrder.view': { session: { restaurantId: restaurant.id, status: 'open' }, members: [{ id: 'member-test', display_name: 'Test Host', is_host: true }], items: [], subtotal: 0, hasUnavailable: false }
    };
    return route.fulfill({ status: 200, contentType: 'application/json', body: trpc(response[endpoint] || []) });
  });

  await page.goto(`/restaurant.html?id=${restaurant.id}#cart=${sharedBasket}`);
  await page.waitForFunction(id => typeof window.startLiveGroupOrder === 'function' && window.AfghanEatsWhatsApp?.updateButton && window.currentRestaurant?.id === id, restaurant.id);
  await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.body.dataset.orderingAvailable)).toBe('false');
  await expectNoOrderPrompts(page);
  await page.evaluate(() => {
    window.__shareInvocations = 0;
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { window.__shareInvocations += 1; } });
    AfghanEatsWhatsApp.updateButton({ restaurant: { phone: '+93700000000' }, restaurantName: 'Shah Restaurant Herat', items: [{ name: 'Kebab', quantity: 1, price: 250 }] });
  });
  await expect(page.locator('#waOrderBtn')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ae_cart'))).toBe('[]');

  await page.evaluate(id => {
    cart = [{ id: 'kebab', restaurantId: id, restaurantName: 'Shah Restaurant Herat', name: 'Kebab', price: 250, qty: 1 }];
    localStorage.setItem('ae_cart', JSON.stringify(cart));
    if (typeof catRenderCart === 'function') catRenderCart();
    else if (typeof renderCart === 'function') renderCart();
  }, restaurant.id);
  const blocked = await page.evaluate(async () => ({
    shareBasket: await shareCart(),
    startGroup: await startLiveGroupOrder(),
    joinGroup: await joinLiveGroup(),
    shareGroup: await shareLiveGroupOrder(),
    loadGroup: await loadGroupView(),
    changeQuantity: await groupQty('row-test', 2),
    removeItem: await removeGroupItem('row-test'),
    cancelGroup: await cancelLiveGroup(),
    reopenGroup: await reopenLiveGroup(),
    checkoutGroup: await groupCheckout(),
    reopenBeforeCheckout: await reopenGroupBeforeCheckout()
  }));
  expect(Object.values(blocked)).toEqual(Array(Object.keys(blocked).length).fill(false));
  expect(groupCalls).toEqual([]);
  await expect.poll(() => page.evaluate(() => window.__shareInvocations)).toBe(0);

  await page.evaluate(() => renderPublicStatus({ orderingEnabled: true, banner: null, incidents: [] }));
  await expect.poll(() => page.evaluate(() => document.body.dataset.orderingAvailable)).toBe('true');
  await expect(page.locator('.cart-order-actions, #waOrderBtn, .group-order, #mobileBasketBar')).toHaveCount(4);
  await expect(page.locator('#startLiveGroupOrder')).toHaveCount(1);
  await expect(page.locator('.cart-order-actions')).toBeVisible();
  await expect(page.locator('.group-order')).toBeVisible();
  await expect(page.locator('#waOrderBtn')).toBeVisible();
  await expect(page.locator('#waOrderBtn')).not.toHaveAttribute('hidden', '');
  await expect(page.locator('#waOrderBtn')).toHaveAttribute('aria-disabled', 'false');
  await expect(page.locator('#waOrderBtn')).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  await page.evaluate(() => shareCart());
  await expect.poll(() => page.evaluate(() => window.__shareInvocations)).toBe(1);

  await page.evaluate(() => { window.prompt = () => 'Test Host'; });
  await page.evaluate(() => startLiveGroupOrder());
  expect(groupCalls.filter(endpoint => endpoint === 'groupOrder.create')).toHaveLength(1);
  expect(groupCalls).toContain('groupOrder.addItem');
  expect(groupCalls).toContain('groupOrder.view');
  await expect.poll(() => page.evaluate(() => AEGROUP.patched)).toBe(true);
  await page.evaluate(() => { currentItem = { id: 'kebab' }; });
  const allowedGroupAdds = groupCalls.filter(endpoint => endpoint === 'groupOrder.addItem').length;
  await page.evaluate(async () => window.addCurrent());
  expect(groupCalls.filter(endpoint => endpoint === 'groupOrder.addItem')).toHaveLength(allowedGroupAdds + 1);
  await page.evaluate(() => renderPublicStatus({ orderingEnabled: false, banner: null, incidents: [] }));
  await expect.poll(() => page.evaluate(() => document.body.dataset.orderingAvailable)).toBe('false');
  await expectNoOrderPrompts(page);
  const pausedGroupAdds = groupCalls.filter(endpoint => endpoint === 'groupOrder.addItem').length;
  expect(await page.evaluate(async () => window.addCurrent())).toBe(false);
  expect(groupCalls.filter(endpoint => endpoint === 'groupOrder.addItem')).toHaveLength(pausedGroupAdds);
  await expect.poll(() => page.evaluate(() => window.__shareInvocations)).toBe(2);
});
