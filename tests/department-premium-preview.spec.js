const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const pages = [
  ['groceries','Groceries','مواد خوراکی'],['health-beauty','Health & Beauty','صحت و زیبایی'],['convenience','Convenience','ضروریات روزانه'],
  ['gifts','Gifts','هدایا'],['electronics','Electronics','لوازم الکترونیکی'],['pet-supplies','Pet Supplies','لوازم حیوانات خانگی']
];
for (const [slug,en,fa] of pages){
 for(const locale of ['en','fa']){
  test(`department ${slug} ${locale}: consistent closed preview and photo cards`,async({page})=>{
    const outbound=[];
    await page.route('**/*', route=>{
      const url=new URL(route.request().url());
      if(url.hostname==='127.0.0.1'||url.hostname==='localhost') return route.continue();
      outbound.push(url.pathname);
      return route.abort();
    });
    await page.addInitScript(value=>localStorage.setItem('ae_lang',value),locale);
    for (const width of [320,390,768,1280]) {
      const height=width>=768?900:844;
      await page.setViewportSize({width,height});
      await page.goto('/'+slug);
      await expect(page.locator('html')).toHaveAttribute('lang',locale);
      await expect(page.locator('html')).toHaveAttribute('dir',locale==='fa'?'rtl':'ltr');
      await expect(page.locator('#departmentHeading')).toContainText(locale==='fa'?fa:en);
      await expect(page.locator('.department-hero-status')).toBeVisible();
      await expect(page.locator('.department-hero-status')).toContainText(locale==='fa'?'به‌زودی':'Coming soon');
      await expect(page.locator('.department-no-shops')).toBeVisible();
      await expect(page.locator('.department-no-shops')).toContainText(locale==='fa'?'سفارش فروشگاهی ثبت نمی‌شود':'no retail order can be placed here');
      await expect(page.locator('.department-side-rail')).toHaveCount(0);
      await expect(page.locator('.department-plan-card')).toHaveCount(4);
      await expect(page.locator('.department-peer')).toHaveCount(7);
      await expect(page.locator('.department-peer[aria-current="page"]')).toHaveAttribute('href','/'+slug);
      await expect(page.locator('.department-owner-callout a')).toHaveAttribute('href','https://afghaneats.net/department-partner.html?department='+slug);
      await expect(page.locator('main a[href="/checkout"],main [data-product],main form')).toHaveCount(0);
      const photos=page.locator('.department-plan-photo');
      for(let i=0;i<4;i++){
        await photos.nth(i).scrollIntoViewIfNeeded();
        await expect.poll(()=>photos.nth(i).evaluate(img=>img.complete&&img.naturalWidth===256&&img.naturalHeight===256)).toBe(true);
      }
      await page.evaluate(()=>window.scrollTo(0,0));
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if(width===390||width===1280){
        const dest=path.join(__dirname,'../test-results/afghan-eats-departments');
        fs.mkdirSync(dest,{recursive:true});
        await page.screenshot({path:path.join(dest,`${slug}-${locale}-${width}x${height}.png`),animations:'disabled'});
      }
      if(width===390){
        await page.locator('.department-hero-actions a[href="#planned-categories"]').click();
        await expect(page).toHaveURL(/#planned-categories$/);
        await expect(page.locator('#planned-categories')).toBeVisible();
      }
    }
    expect(outbound.filter(s=>/orders\.place|application.*submit|retail.*order|checkout/.test(s))).toHaveLength(0);
  });
 }
}
