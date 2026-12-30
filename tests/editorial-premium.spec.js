const {test,expect}=require('@playwright/test');
const paused={orderingEnabled:false,orderingMessageEn:'New ordering is temporarily paused.',orderingMessageDari:'ثبت سفارش جدید موقتاً متوقف است.',banner:null,incidents:[]};
async function setup(page){await page.route('https://afghaneats-api.onrender.com/**',r=>r.fulfill({json:{result:{data:{json:new URL(r.request().url()).pathname.endsWith('platform.publicStatus')?paused:[]}}},headers:{'Access-Control-Allow-Origin':'*'}}))}
for(const lang of ['en','fa'])test('editorial stage stays bounded, links fit, motion pauses '+lang,async({page})=>{
 await setup(page);await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),lang);
 await page.goto('/');const stage=page.locator('.ae-editorial-stage');
 await expect(stage).toHaveAttribute('data-ae-motion','running');
 const control=stage.locator('.ae-motion-toggle');
 await control.click();await expect(stage).toHaveAttribute('data-ae-motion','paused');await expect(control).toHaveAttribute('aria-pressed','true');
 expect(await stage.locator('img').evaluate(el=>getComputedStyle(el).animationPlayState)).toBe('paused');
 await control.click();await expect(stage).toHaveAttribute('data-ae-motion','running');
 for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const a=await stage.boundingBox(),b=await page.locator('#aeHomeSearch').boundingBox();expect(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y).toBeTruthy();
  const links=page.locator('.dish-trail a');await expect(links).toHaveCount(8);
  for(const image of await links.locator('img').all())await expect.poll(()=>image.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 }
 await page.emulateMedia({reducedMotion:'reduce'});await expect(control).toBeHidden();expect(await stage.locator('img').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
});
for(const lang of ['en','fa'])test('compact menu cards show readable price and plus without clipping '+lang,async({page})=>{
 const menu={categories:[{id:'one',name:'Grill',name_dari:'کباب'}],items:[1,2,3].map(n=>({id:'food-'+n,category_id:'one',name:'Special grill for two '+n,name_dari:'کباب مخصوص دو نفر '+n,price:650,is_available:true,image_url:null}))};
 const restaurant={id:'editorial-fixture',name:'Review Kitchen',name_dari:'آشپزخانه آزمایشی',city:'Herat',status:'active',listing_mode:'directory',public_menu_item_count:3,has_delivery:false};
 await page.route('https://afghaneats-api.onrender.com/**',r=>{const endpoint=new URL(r.request().url()).pathname.split('/').pop();return r.fulfill({json:{result:{data:{json:endpoint==='platform.publicStatus'?paused:endpoint==='restaurants.list'?[restaurant]:endpoint==='restaurants.getMenu'||endpoint==='restaurants.getBrowseMenu'?menu:[]}}},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),lang);
 await page.setViewportSize({width:390,height:844});await page.goto('/restaurant.html?id=editorial-fixture');
 const cards=page.locator('#menuContent .menu-item');await expect(cards).toHaveCount(3);
 const a=await cards.nth(0).boundingBox(),b=await cards.nth(1).boundingBox();
 expect(Math.abs(a.y-b.y)).toBeLessThan(3);expect(Math.abs(a.x-b.x)).toBeGreaterThan(50);
 for(const card of await cards.all()){const plus=card.locator('.browse-add-btn');await expect(plus).toBeVisible();const r=await plus.boundingBox();expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);await expect(card.locator('.menu-price')).toBeVisible();}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.setViewportSize({width:320,height:800});const c=await cards.nth(0).boundingBox(),d=await cards.nth(1).boundingBox();expect(d.y).toBeGreaterThan(c.y);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
test('tiny logo thumbnail receives approved logo rather than pretending to be venue photography',async({page})=>{
 const restaurant={id:'e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2',name:'Food Box Restaurant',name_dari:'فود باکس',city:'Herat',status:'active',listing_mode:'directory',public_menu_item_count:20,logo_url:'/assets/restaurant-logos/food-box-restaurant.jpg'};
 await page.route('https://afghaneats-api.onrender.com/**',r=>{const endpoint=new URL(r.request().url()).pathname.split('/').pop();return r.fulfill({json:{result:{data:{json:endpoint==='platform.publicStatus'?paused:endpoint==='restaurants.list'?[restaurant]:[]}}},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/');const card=page.locator('#homeRestaurants .restaurant-card').filter({hasText:'Food Box Restaurant'});await expect(card).toBeVisible();const logo=card.locator('.ae-editorial-verified-logo img');await expect(logo).toHaveAttribute('src','/assets/restaurant-logos/menu-brands/foodbox.png');await expect(card.locator('.ae-editorial-logo-caption .en-copy')).toHaveText('Restaurant logo');await expect(card.locator('.ae-editorial-verified-logo')).toBeVisible();
});
