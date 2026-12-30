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
   if(['partner.html','claim.html','partner-onboarding.html','department-partner.html','organizations/index.html'].includes(route)){
     await expect(page.locator(route==='partner.html'?'main.flow-wrap .ps-hero':'main.flow-wrap .flow-hero')).toBeVisible();
     const visibleField=page.locator('main input:not([type=hidden]):visible, main select:visible').first();
     await expect(visibleField).toBeVisible();
     const firstBox=await visibleField.boundingBox();
     if(route==='partner.html'){
       // Partner benefits are intentionally presented before the direct form; both paths remain within reach.
       const start=page.locator('.ps-hero a[href="/partner-onboarding"]'), direct=page.locator('.ps-hero a[href="#apply"]');
       await expect(start).toBeVisible();await expect(direct).toBeVisible();
       expect((await direct.boundingBox()).y).toBeLessThan(800);
       await expect(page.locator('#partner-benefits-title')).toBeVisible();
       expect(firstBox.y).toBeGreaterThan((await page.locator('#partner-benefits-title').boundingBox()).y);
     }else expect(firstBox.y).toBeLessThan(800);
     await expect(page.locator('main .flow-status')).toHaveCount(['partner.html','partner-onboarding.html','organizations/index.html'].includes(route)?1:0);
     if(route==='department-partner.html'){
       await expect(page.locator('#application-fields')).toHaveJSProperty('disabled',true);
       await expect(page.locator('#application-fields input[name="businessName"]')).toBeDisabled();
       await expect(page.locator('#application-submit')).toBeDisabled();
     }
   }
   const dest=path.join(__dirname,'../test-results/afghan-eats-ux/public-chrome');
   fs.mkdirSync(dest,{recursive:true});
   const name=route.split('?')[0].replace(/[^a-z0-9-]/gi,'-');
   await page.screenshot({path:path.join(dest,name+'-'+locale+'-390.png'),animations:'disabled',timeout:10000});
   if(['partner.html','claim.html','rider.html'].includes(route)){
      const disclosure=page.locator('main details[id$="-tracking"]');
      await expect(disclosure).toHaveJSProperty('open',false);
      await disclosure.locator('summary').click();
      await expect(disclosure.locator('input[name="reference"]')).toBeVisible();
      await disclosure.locator('summary').click();
      await expect(disclosure).toHaveJSProperty('open',false);
      await page.evaluate(()=>window.scrollTo(0,0));
   }
   const next=locale==='fa'?'en':'fa';await group.locator('[data-ae-language="'+next+'"]').click();
   await expect(page.locator('html')).toHaveAttribute('lang',next);
   await expect(group.locator('[data-ae-language="'+next+'"]')).toHaveAttribute('aria-pressed','true');
   await page.setViewportSize({width:1280,height:900});
   await expect(group).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
   if(route==='rider.html'){
      await expect(page.locator('.ra-intro')).toBeVisible();
      await expect(page.locator('#raAuthForm')).toBeVisible();
      await expect(page.locator('#raAuthForm input[name=email]')).toBeVisible();
      await expect(page.locator('input[name=nationalIdNumber], input[type=file]')).toHaveCount(0);
      await expect(page.locator('a[href="/rider-portal.html"]')).toBeVisible();
   }
   await page.screenshot({path:path.join(dest,name+'-'+next+'-1280.png'),animations:'disabled',timeout:10000});
  });
 }
}
