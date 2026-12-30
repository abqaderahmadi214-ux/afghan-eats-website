const {test, expect} = require('@playwright/test');
const links = [
  ['/restaurants','Restaurants','رستورانت‌ها'],
  ['/orders','Orders','سفارش‌ها'],
  ['/account','Account','حساب کاربری'],
  ['/help','Help','راهنما'],
  ['/partner','For restaurants','برای رستورانت‌ها'],
  ['/organizations/','For organizations','برای سازمان‌ها'],
  ['/rider','For riders','برای رایدرها'],
  ['/about','About us','درباره ما'],
  ['/careers','Careers','فرصت‌های کاری'],
  ['/privacy','Privacy','حریم خصوصی'],
  ['/terms','Terms','شرایط استفاده'],
  ['/data-deletion','Data deletion','حذف معلومات'],
];
for(const language of ['en','fa']) {
  test('public section footer is clear, bilingual and responsive ('+language+')',async({page})=>{
    await page.addInitScript(v=>localStorage.setItem('ae_lang',v),language);
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    for(const width of [390,1366]) {
      await page.setViewportSize({width,height:844});
      for (const route of ['/','/about','/partner','/organizations/index.html','/careers','/rider']) {
        await page.goto(route,{waitUntil:'domcontentloaded'});
        const footer=page.locator('footer.ae-refined-footer');
        await expect(footer).toHaveCount(1);
        await expect(page.locator('html')).toHaveAttribute('dir',language==='fa'?'rtl':'ltr');
        for(const [url,en,fa] of links) {
          const a=footer.locator('a[href="'+url+'"]');
          await expect(a).toHaveCount(1);
          await expect(a).toBeVisible();
          await expect(a.locator(language==='fa'?'.fa-copy':'.en-copy')).toHaveText(language==='fa'?fa:en);
          await expect(a.locator(language==='fa'?'.en-copy':'.fa-copy')).toBeHidden();
        }
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  });
}
test('careers dark-card headings use light text',async({page})=>{
 await page.goto('/careers');
 for(const selector of ['.careers-value-card h2','.careers-process h2']) {
   await expect(page.locator(selector)).toHaveCSS('color','rgb(255, 255, 255)');
 }
});
