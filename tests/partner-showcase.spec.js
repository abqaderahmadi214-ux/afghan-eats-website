const {test,expect}=require('@playwright/test');
for(const [locale,width] of [['fa',390],['en',390],['fa',1366],['en',1366]]){
 test('partner showcase keeps benefits and both application routes available '+locale+' '+width,async({page})=>{
  await page.addInitScript(l=>localStorage.setItem('ae_lang',l),locale);
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'&&r.request().method()==='GET'?r.continue():r.abort());
  await page.setViewportSize({width,height:900});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/partner');
  await expect(page.locator('.ps-hero')).toBeVisible();
  await expect(page.locator('.ps-hero a[href="/partner-onboarding"]')).toBeVisible();
  await expect(page.locator('.ps-hero a[href="/owner.html"]')).toBeVisible();
  const direct=page.locator('.ps-hero a[href="#apply"]');
  await expect(direct).toBeVisible();
  await expect(page.locator('.ps-branch-card')).toHaveCount(4);await expect(page.locator('.ps-card')).toHaveCount(4);await expect(page.locator('.ps-mini')).toHaveCount(3);
  await expect(page.locator('.flow-status')).toContainText('Consumer orders and delivery are paused in Herat');
  await expect(page.locator('.ps-hero-caption')).toContainText('illustrative data');
  await page.locator('#ps-finance').scrollIntoViewIfNeeded();
  await expect.poll(()=>page.locator('.ps-hero img:visible,.ps-section img:visible').evaluateAll(imgs=>imgs.every(x=>x.complete&&x.naturalWidth>0))).toBe(true);
  await expect(page.locator('.ps-section img:visible')).toHaveCount(6);
  await expect(page.locator('.ps-chip')).toHaveCSS('animation-name','none');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await direct.click();await expect(page).toHaveURL(/#apply$/);await expect(page.locator('#apply form[onsubmit^="submitPartnerApplication"] input[name="restaurantName"]')).toBeVisible();
  await expect(page.locator('#apply input,#apply select,#apply textarea')).toHaveCount(10);
  expect(await page.locator('#apply form').getAttribute('onsubmit')).toBe('submitPartnerApplication(event)');
 });
}
