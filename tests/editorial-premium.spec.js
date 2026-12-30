const {test,expect}=require('@playwright/test');
const paused={orderingEnabled:false,orderingMessageEn:'New ordering is temporarily paused.',orderingMessageDari:'ثبت سفارش جدید موقتاً متوقف است.',banner:null,incidents:[]};
async function setup(page){await page.route('https://afghaneats-api.onrender.com/**',r=>r.fulfill({json:{result:{data:{json:new URL(r.request().url()).pathname.endsWith('platform.publicStatus')?paused:[]}}},headers:{'Access-Control-Allow-Origin':'*'}}))}
// Measure the actual onscreen rotation, not merely a string change.
async function rotationSample(sprite,stage){return sprite.evaluate((el,stageSelector)=>{
 const r=el.getBoundingClientRect(),s=document.querySelector(stageSelector).getBoundingClientRect();
 return {angle:Math.atan2((r.y+r.height/2-s.y-s.height/2)/(s.height*.335),(r.x+r.width/2-s.x-s.width/2)/(s.width*.355)),time:performance.now()};
 },stage);}
async function expectGentleRate(sprite,stage){
 const before=await rotationSample(sprite,stage);
 await sprite.page().waitForTimeout(500);
 const after=await rotationSample(sprite,stage),delta=(after.angle-before.angle+Math.PI*3)%(Math.PI*2)-Math.PI;
 const rate=Math.abs(delta)*180/Math.PI/((after.time-before.time)/1000);
 expect(rate).toBeGreaterThan(25);
 expect(rate).toBeLessThan(58);
}

for(const lang of ['en','fa'])test('all eight photos orbit, land on their exact cards, reverse and honour motion preferences '+lang,async({page})=>{
 await setup(page);await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),lang);
 await page.goto('/');const stage=page.locator('.ae-food-orbit-stage'),control=stage.locator('.ae-motion-toggle'),flights=page.locator('.ae-orbit-layer[data-orbit-scope=food] .ae-orbit-flight'),targets=page.locator('.dish-trail a img');
 await expect(stage).toHaveAttribute('data-ae-motion','running');await expect(flights).toHaveCount(8);
 await expect.poll(()=>targets.evaluateAll(a=>a.every(i=>getComputedStyle(i).opacity==='0'&&getComputedStyle(i.closest('a')).opacity==='0'))).toBe(true);
 expect(await page.locator('#aeHomeArea').evaluate(el=>getComputedStyle(el,'::placeholder').color)).toBe('rgb(49, 93, 77)');
 const silhouette=await flights.first().evaluate(i=>getComputedStyle(i).clipPath);expect(silhouette).toContain('ellipse');
 expect(await flights.evaluateAll(a=>a.map(i=>i.getAttribute('src')))).toEqual(await targets.evaluateAll(a=>a.map(i=>i.getAttribute('src'))));
 await expectGentleRate(flights.first(),'.ae-food-orbit-stage');
 expect(await control.evaluate(e=>getComputedStyle(e).clipPath)).toContain('inset');
 await control.focus();await control.press('Enter');await expect(stage).toHaveAttribute('data-ae-motion','paused');await expect(control).toHaveAttribute('aria-pressed','true');await expect(targets.first()).toHaveCSS('opacity','1');
 await control.press('Enter');await expect(stage).toHaveAttribute('data-ae-motion','running');await control.blur();
 for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const a=await stage.boundingBox(),b=await page.locator('#aeHomeSearch').boundingBox();expect(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y).toBeTruthy();
  await expect(targets).toHaveCount(8);
  for(const image of await targets.all())await expect.poll(()=>image.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));await expect(stage).toHaveAttribute('data-ae-motion','running');
 const endpoint=await targets.first().evaluate(i=>i.getBoundingClientRect().top+scrollY-Math.min(215,innerHeight*.28));
 await page.evaluate(y=>scrollTo(0,y*.5),endpoint);await expect(stage).toHaveAttribute('data-ae-motion','flight');
 expect(await targets.evaluateAll(a=>a.every(i=>getComputedStyle(i).opacity==='0'&&getComputedStyle(i.closest('a')).opacity==='0'))).toBe(true);
 expect(await flights.evaluateAll(a=>a.every(i=>getComputedStyle(i).clipPath.startsWith('ellipse')&&getComputedStyle(i).opacity==='1'))).toBe(true);
 await page.evaluate(y=>scrollTo(0,y-12),endpoint);await expect(stage).toHaveAttribute('data-ae-motion','flight');
 await expect.poll(()=>page.evaluate(()=>{const a=[...document.querySelectorAll('.ae-orbit-layer[data-orbit-scope=food] .ae-orbit-flight')],b=[...document.querySelectorAll('.dish-trail a img')];return a.every((el,i)=>{const target=b[i],docked=target.dataset.aeOrbitDocked==='true';if(docked)return el.hidden&&getComputedStyle(target).opacity==='1'&&getComputedStyle(target.closest('a')).opacity==='1';const f=el.getBoundingClientRect(),t=target.getBoundingClientRect();return !el.hidden&&getComputedStyle(target).opacity==='0'&&Math.abs(f.x+f.width/2-t.x-t.width/2)<13&&Math.abs(f.y+f.height/2-t.y-t.height/2)<13;});})).toBe(true);

 await page.evaluate(y=>scrollTo(0,y+20),endpoint);await expect(stage).toHaveAttribute('data-ae-motion','landed');await expect(page.locator('.ae-orbit-layer[data-orbit-scope=food]')).toBeHidden();await expect(targets.first()).toHaveCSS('opacity','1');
 await page.evaluate(()=>scrollTo(0,0));await expect(stage).toHaveAttribute('data-ae-motion','running');
 await page.emulateMedia({reducedMotion:'reduce'});await expect(control).toBeHidden();await expect(page.locator('.ae-orbit-layer[data-orbit-scope=food]')).toBeHidden();await expect(targets.first()).toHaveCSS('opacity','1');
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

for(const lang of ['en','fa'])test('seven departments orbit only in view, dock independently and preserve availability '+lang,async({page})=>{
 await setup(page);await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),lang);
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const stage=page.locator('.ae-department-orbit-stage'),trail=page.locator('.ae-home-department-nav'),layer=page.locator('.ae-orbit-layer[data-orbit-scope=departments]'),flights=layer.locator('.ae-orbit-flight'),targets=trail.locator('a img');
 await expect(targets).toHaveCount(7);await expect(flights).toHaveCount(7);await expect(layer).toBeHidden();await expect(page.locator('#aeMarketplaceHeading')).toContainText(lang==='fa'?'بازار افغان ایتس':'Afghan Eats Marketplace');
 const y=await stage.evaluate(e=>e.getBoundingClientRect().top+scrollY-240);await page.evaluate(y=>scrollTo(0,y),y);await expect(stage).toHaveAttribute('data-ae-motion','running');
 expect(await flights.evaluateAll(a=>a.map(i=>i.getAttribute('src')))).toEqual(await targets.evaluateAll(a=>a.map(i=>i.getAttribute('src'))));expect(await targets.evaluateAll(a=>a.every(i=>getComputedStyle(i).opacity==='0'&&getComputedStyle(i.closest('a')).opacity==='0'))).toBe(true);
 await expectGentleRate(flights.nth(1),'.ae-department-orbit-stage');
 expect(await flights.nth(1).evaluate(i=>getComputedStyle(i).clipPath)).toBe('none');
 const end=await targets.first().evaluate(i=>i.getBoundingClientRect().top+scrollY-Math.min(215,innerHeight*.28));await page.evaluate(y=>scrollTo(0,y+45),end);
 await expect(stage).toHaveAttribute('data-ae-motion','landed');await expect(layer).toBeHidden();expect(await targets.evaluateAll(a=>a.every(i=>getComputedStyle(i).opacity==='1'&&getComputedStyle(i.closest('a')).opacity==='1'))).toBe(true);
 expect(await targets.evaluateAll(imgs=>imgs.every(img=>{const a=img.getBoundingClientRect(),b=img.parentElement.getBoundingClientRect();return a.height<=b.height+.5&&a.width<=b.width+.5;}))).toBe(true);
 await expect(trail.locator('a.is-coming-soon')).toHaveCount(6);await expect(trail.locator('a.is-available')).toHaveCount(1);await expect(trail.locator('[data-department=restaurants]')).toHaveAttribute('href','/restaurants');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.emulateMedia({reducedMotion:'reduce'});await expect(stage.locator('.ae-motion-toggle')).toBeHidden();await expect(layer).toBeHidden();
});
