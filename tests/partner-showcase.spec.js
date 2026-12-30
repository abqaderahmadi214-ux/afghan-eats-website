const {test,expect}=require('@playwright/test');
for(const [locale,width] of [['fa',390],['en',390],['fa',1366],['en',1366]]){
 test('partner showcase keeps benefits and both application routes available '+locale+' '+width,async({page})=>{
  await page.addInitScript(l=>localStorage.setItem('ae_lang',l),locale);
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'&&r.request().method()==='GET'?r.continue():r.abort());
  await page.setViewportSize({width,height:900});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/partner');
  await expect(page.locator('.ps-hero')).toBeVisible();
  await expect(page.locator('.ps-hero a[href="/partner-application"]')).toBeVisible();
  await expect(page.locator('.ps-hero a[href="/owner.html"]')).toBeVisible();
  const direct=page.locator('.ps-hero a[href="/partner-application"]');
  await expect(page.locator('main form')).toHaveCount(0);
  await expect(page.locator('#partner-tracking')).toHaveCount(0);
  await expect(direct).toBeVisible();
  await expect(page.locator('.ps-branch-card')).toHaveCount(4);await expect(page.locator('.ps-card')).toHaveCount(4);await expect(page.locator('.ps-mini')).toHaveCount(3);
  await expect(page.locator('.flow-status')).toContainText('Consumer orders and delivery are paused in Herat');
  await expect(page.locator('.ps-hero-caption')).toContainText('illustrative data');
  await page.locator('#ps-finance').scrollIntoViewIfNeeded();
  await expect.poll(()=>page.locator('.ps-hero img:visible,.ps-section img:visible').evaluateAll(imgs=>imgs.every(x=>x.complete&&x.naturalWidth>0))).toBe(true);
  await expect(page.locator('.ps-section img:visible')).toHaveCount(6);
  await expect(page.locator('.ps-chip')).toHaveCSS('animation-name','none');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await direct.click();await expect(page).toHaveURL(/\/partner-application(?:\.html)?$/);await expect(page.locator('#apply form[onsubmit^="submitPartnerApplication"] input[name="restaurantName"]')).toBeVisible();
  await expect(page.locator('#apply input,#apply select,#apply textarea')).toHaveCount(11);
  await expect(page.locator('a[href="/partner-onboarding"]')).toBeVisible();
  await expect(page.locator('#partner-tracking')).toHaveCount(1);
  await expect(page.locator('.ps-card')).toHaveCount(0);
  expect(await page.locator('#apply form').getAttribute('onsubmit')).toBe('submitPartnerApplication(event)');
  await page.goto('/partner#partner-tracking');await expect(page).toHaveURL(/\/partner-application#partner-tracking$/);
 });
}
test('hosted review application never sends a real form submission',async({page})=>{
 const fs=require('node:fs'),path=require('node:path');
 const root=path.join(__dirname,'..'),sent=[];
 await page.addInitScript(()=>localStorage.setItem('ae_lang','en'));
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(r.request().method()==='POST'){sent.push(u.href);return r.abort();}
  if(u.hostname!=='draft-preview.netlify.app')return r.abort();
  let file=u.pathname.substring(1);if(file==='partner-application')file+='.html';
  const full=path.resolve(root,file); if(!full.startsWith(root+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile())return r.fulfill({status:404,body:''});
  return r.fulfill({body:fs.readFileSync(full),contentType:mime[path.extname(full)]||'application/octet-stream'});
 });
 await page.goto('https://draft-preview.netlify.app/partner-application');
 await expect(page.locator('#partnerPreviewSafety')).toBeVisible();
 await page.locator('#apply [name="restaurantName"]').fill('Synthetic test restaurant');
 await page.locator('#apply [name="ownerName"]').fill('Synthetic test owner');
 await page.locator('#apply [name="phone"]').fill('+93700000000');
 await page.locator('#apply [name="email"]').fill('synthetic@example.invalid');
 await page.locator('#apply [name="province"]').selectOption('kabul');
 await page.locator('#apply [name="district"]').fill('Test district');
 await page.locator('#apply [name="address"]').fill('Synthetic location');
 await page.locator('#apply button[type="submit"]').click();
 await expect(page.locator('#partnerResult')).toContainText('No actual application');
 expect(sent).toEqual([]);
});
