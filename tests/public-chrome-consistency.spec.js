const {test,expect}=require('@playwright/test');
const fs=require('node:fs');const path=require('node:path');
const pages=['index.html','restaurants.html','restaurant.html?id=shah-restaurant-herat','checkout.html','account.html','orders.html','order.html?id=demo-not-a-real-order','help.html','partner.html','claim.html','rider.html','partner-onboarding.html','department-partner.html','organizations/index.html','groceries.html','health-beauty.html','convenience.html','gifts.html','electronics.html','pet-supplies.html','discover.html','about.html','careers.html','status.html','privacy.html','terms.html','data-deletion.html','404.html'];
for(const route of pages){
 for(const locale of ['en','fa']){
  test('consistent public chrome '+route+' '+locale,async({page})=>{
   await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(['127.0.0.1','localhost'].includes(u.hostname)&&['GET','HEAD'].includes(r.request().method()))return r.continue();
    return r.abort();
   });
   await page.addInitScript(value=>{if(!sessionStorage.getItem('ae-chrome-test-initialized')){localStorage.setItem('ae_lang',value);sessionStorage.setItem('ae-chrome-test-initialized','1')}},locale);
   await page.setViewportSize({width:390,height:844});
   await page.goto('/'+route,{waitUntil:'domcontentloaded'});
   const group=page.locator('.ae-language-switch');
   await expect(group).toHaveCount(1);
   await expect(group).toBeVisible();
   if(['partner.html','claim.html','rider.html','partner-onboarding.html','department-partner.html','organizations/index.html','careers.html','order.html?id=demo-not-a-real-order'].includes(route)) await expect(page.locator('#aePlatformStatus')).toHaveCount(0);
   await expect(group.locator('[data-ae-language="'+locale+'"]')).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('html')).toHaveAttribute('lang',locale);
   await expect(group.getByRole('button',{name:'English',exact:true})).toBeVisible();
   await expect(group.getByRole('button',{name:'دری (افغانستان)'})).toBeVisible();
   expect(await group.locator('.ae-language-flag').count()).toBe(2);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
   const dest=path.join(__dirname,'../test-results/afghan-eats-ux/public-chrome');
   fs.mkdirSync(dest,{recursive:true});
   const name=route.split('?')[0].replace(/[^a-z0-9-]/gi,'-');
   await page.screenshot({path:path.join(dest,name+'-'+locale+'-390.png'),animations:'disabled',timeout:10000});
   const next=locale==='fa'?'en':'fa';await group.locator('[data-ae-language="'+next+'"]').click();
   await expect(page.locator('html')).toHaveAttribute('lang',next);
   await expect(group.locator('[data-ae-language="'+next+'"]')).toHaveAttribute('aria-pressed','true');
   await page.setViewportSize({width:1280,height:900});
   await expect(group).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
   await page.screenshot({path:path.join(dest,name+'-'+next+'-1280.png'),animations:'disabled',timeout:10000});
  });
 }
}
