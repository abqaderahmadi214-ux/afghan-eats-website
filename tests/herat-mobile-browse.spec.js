const {test, expect} = require('@playwright/test');

const restaurant = {
  id: 'herat-layout-sample', name: 'Herat Kitchen', name_dari: 'آشپزخانه هرات',
  status: 'active', is_open: true, city: 'Herat', district: 'Gulha', address: 'Gulha Circle, Herat',
  cuisine_tags: ['Afghan'], verification_status: 'owner_confirmed', has_delivery: true,
  has_takeaway: true, cover_image_url: '/assets/images/ae-category-kebab-original.jpg'
};

for (const language of ['fa', 'en']) {
  test('Restaurant search and the first card fit above mobile navigation in '+language, async ({page})=>{
    await page.route('https://afghaneats-api.onrender.com/**', async route=>{
      const endpoint = new URL(route.request().url()).pathname.split('/').pop();
      const responses = {
        'restaurants.list': [restaurant],
        'platform.publicStatus': {orderingEnabled: false},
        'orders.quote': {restaurantId: restaurant.id, fulfillment: 'delivery', deliveryFee: 50, minimumOrder: 0, etaMin:20, etaMax:35, source:'test'}
      };
      await route.fulfill({json:{result:{data:{json:responses[endpoint] || []}}}, headers:{'Access-Control-Allow-Origin':'*'}});
    });
    await page.addInitScript(lang=>{
      localStorage.setItem('ae_lang',lang);
      localStorage.setItem('ae_address','Herat Citadel, Herat, Afghanistan');
    },language);
    await page.setViewportSize({width:360,height:702});
    await page.goto('/restaurants');
    await expect(page.locator('#aeOrderingPauseContext')).toBeVisible();
    await expect(page.locator('#restaurantGrid .restaurant-card').first()).toBeVisible();
    await expect(page.locator('#aeLocationArea')).toBeHidden();
    await page.evaluate(()=>document.fonts.ready);
    for(const width of [320,360,390,412]) {
      await page.setViewportSize({width,height:702});
      const stats = await page.evaluate(()=>{
        const rect = selector=>document.querySelector(selector).getBoundingClientRect();
        const controls=['.header .brand','#aeBrowseAreaTrigger','.header .lang','.header .ae-cart'].map(rect).sort((a,b)=>a.left-b.left);
        return {
          overlap: controls.some((b,i)=>b.left < -1 || b.right > innerWidth+1 || b.width<1 || (i>0 && controls[i-1].right>b.left+0.5)),
          page: document.documentElement.scrollWidth,
          search: rect('#search').bottom,
          first: rect('#restaurantGrid .restaurant-card').top,
          nav:rect('.mobile-nav').top
        };
      });
      expect(stats.overlap).toBe(false);
      expect(stats.page).toBeLessThanOrEqual(width+1);
      expect(stats.search).toBeLessThan(305);
      expect(stats.first).toBeGreaterThan(stats.search);
      expect(stats.first).toBeLessThan(stats.nav-120);
    }
    await page.locator('.herat-areas summary').click();
    await expect(page.locator('#aeLocationArea')).toBeVisible();
    await page.locator('#aeLocationArea').fill('Gulha Circle');
    await page.locator('#aeLocationBrowseForm button').click();
    await expect(page).toHaveURL(/area=Gulha/);
    await expect(page.locator('#aeClearLocationBrowseArea')).toBeVisible();
    await page.locator('#aeClearLocationBrowseArea').click();
    await expect(page).not.toHaveURL(/area=/);
    await page.locator('#aeBrowseAreaTrigger').click();
    await expect(page.locator('#aeBrowseAreaInput')).toHaveValue('Herat Citadel, Herat, Afghanistan');
  });
}
