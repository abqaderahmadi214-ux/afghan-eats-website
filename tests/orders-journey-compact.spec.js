const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const priorOrder={orderId:'synthetic-order',orderNumber:'DEMO-1',restaurantId:'fixture-restaurant',restaurantName:'Sample restaurant',status:'delivered',createdAt:'2026-12-01T10:00:00Z',total:250,items:[{id:'demo-kebab',name:'Kebab',price:250,quantity:1}]};
for(const locale of ['en','fa']) for(const width of [320,390,1280]){
 test(`orders history is compact and trackable during pause (${locale} ${width}px)`,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(({locale,priorOrder})=>{
    localStorage.setItem('ae_lang',locale);
    localStorage.setItem('ae_orders',JSON.stringify([priorOrder]));
    localStorage.setItem('ae_cart','[]');
  },{locale,priorOrder});
  const writes=[];
  await page.route('https://afghaneats-api.onrender.com/**',async route=>{
    const endpoint=new URL(route.request().url()).pathname.split('/').pop();
    if(endpoint==='orders.place')writes.push(endpoint);
    await route.fulfill({json:{result:{data:{json:endpoint==='platform.publicStatus'?{orderingEnabled:false}:[]}}},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/orders');
  await expect(page.locator('body')).toHaveAttribute('data-ordering-available','false');
  await expect(page.locator('.ae-language-switch button[aria-pressed="true"]')).toHaveAttribute('data-ae-language',locale);
  await expect(page.locator('#aeMarketplaceTabs,#aeOrderingPauseContext,#aePlatformStatus')).toHaveCount(0);
  const order=page.locator('#orderHistory .order-card');
  await expect(order).toHaveCount(1);
  await page.evaluate(()=>renderLocalOrders());
  await expect(order).toHaveCount(1);
  await expect(order).toContainText('DEMO-1');
  await expect(order).toContainText(locale==='fa'?'تحویل شد':'Delivered');
  await expect(order.getByRole('link',{name:locale==='fa'?'پیگیری سفارش':'Track order'})).toHaveAttribute('href','/order?id=synthetic-order');
  await expect(page.locator('[data-order-again]')).toBeHidden();
  expect(await page.evaluate(()=>{window.reorderLocal(0);return localStorage.getItem('ae_cart')})).toBe('[]');
  expect(writes).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width===390||width===1280){const dir=path.join(__dirname,'../test-results/afghan-eats-ux');fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:path.join(dir,`orders-${locale}-${width}.png`),animations:'disabled'});}
  await page.evaluate(()=>renderPublicStatus({orderingEnabled:true,banner:null,incidents:[]}));
  await expect(page.locator('[data-order-again]')).toBeVisible();
  await expect(order.getByRole('link',{name:locale==='fa'?'پیگیری سفارش':'Track order'})).toBeVisible();
 });
}
