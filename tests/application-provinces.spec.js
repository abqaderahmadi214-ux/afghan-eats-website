const {test,expect}=require('@playwright/test');
const API='https://afghaneats-api.onrender.com/';
const expected=['badakhshan','badghis','baghlan','balkh','bamyan','daykundi','farah','faryab','ghazni','ghor','helmand','herat','jawzjan','kabul','kandahar','kapisa','khost','kunar','kunduz','laghman','logar','nangarhar','nimroz','nuristan','paktika','paktiya','panjshir','parwan','samangan','sar-e-pul','takhar','uruzgan','wardak','zabul'];
for(const route of ['/partner-application','/partner-onboarding','/department-partner']){
 test('all 34 provinces are required in '+route,async({page})=>{
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await page.goto(route);
  const control=page.locator('select[name="province"]');
  await expect(control).toHaveCount(1);
  expect(await control.evaluate(e=>Array.from(e.options).map(x=>x.value).filter(Boolean))).toEqual(expected);
  await expect(control).toHaveJSProperty('required',true);
  expect(await control.inputValue()).toBe('');
 });
}
test('direct registration sends a selected province and preserves the exact address in existing backend contract',async({page})=>{
 const requests=[];
 await page.route(API+'**',async r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.pathname.endsWith('operations.applyPartner')){
   requests.push(req.postDataJSON().json);
   return r.fulfill({status:200,json:{result:{data:{json:{success:true,reference:'AEP-DEMO-001',emailVerified:false,verificationEmailSent:false}}}},headers:{'Access-Control-Allow-Origin':'*'}});
  }
  return r.fulfill({json:{result:{data:{json:{orderingEnabled:false}}}},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('/partner-application');
 await page.locator('#apply [name="restaurantName"]').fill('Synthetic Kabul restaurant');
 await page.locator('#apply [name="ownerName"]').fill('Synthetic owner');
 await page.locator('#apply [name="phone"]').fill('+93700000000');
 await page.locator('#apply [name="email"]').fill('synthetic@example.invalid');
 await page.locator('#apply [name="province"]').selectOption('kabul');
 await page.locator('#apply [name="district"]').fill('District 3');
 await page.locator('#apply [name="address"]').fill('Synthetic address');
 await page.locator('#apply button[type="submit"]').click();
 await expect(page.locator('#partnerResult')).toContainText('AEP-DEMO-001');
 expect(requests).toHaveLength(1);
 expect(requests[0]).toMatchObject({province:'kabul',district:'District 3',address:'Province: Kabul / کابل — Synthetic address'});
});
test('restaurant registration language switch keeps province and all entered form values without persisting personal data',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 for(const route of ['/partner-application','/partner-onboarding']){
  await page.goto(route);await page.locator('[data-ae-language="en"]').click().catch(()=>{});
  await page.locator('[name="province"]').selectOption('kabul');
  await page.locator('[name="restaurantName"]').fill('Synthetic private restaurant');
  await page.locator('[name="ownerName"]').fill('Synthetic Owner');
  await page.locator('[name="address"]').fill('Synthetic private address');
  const before=await page.evaluate(()=>performance.timeOrigin);
  await page.locator('[data-ae-language="fa"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang','fa');
  await expect(page.locator('[name="province"]')).toHaveValue('kabul');
  await expect(page.locator('[name="restaurantName"]')).toHaveValue('Synthetic private restaurant');
  await expect(page.locator('[name="address"]')).toHaveValue('Synthetic private address');
  expect(await page.evaluate(()=>performance.timeOrigin)).toBe(before);
  expect(await page.evaluate(()=>Object.values(localStorage).join(' '))).not.toContain('Synthetic private');
  expect(await page.evaluate(()=>Object.values(sessionStorage).join(' '))).not.toContain('Synthetic private');
  await page.locator('[data-ae-language="en"]').click();await expect(page.locator('[name="province"]')).toHaveValue('kabul');
 }
});
test('guided onboarding keeps the active step as well as province across language changes',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/partner-onboarding');
 for(const [name,value] of Object.entries({restaurantName:'Synthetic partner',ownerName:'Test Owner',phone:'+93700000000',email:'synthetic@example.invalid',district:'District 3',address:'Synthetic address'}))await page.locator('[name="'+name+'"]').fill(value);
 await page.locator('[name="province"]').selectOption('balkh');
 await page.locator('#onboardingNext').click();
 await expect(page.locator('[data-onboarding-step]').nth(1)).toBeVisible();
 await page.locator('[name="cuisine"]').fill('Kebab');
 const next=(await page.locator('html').getAttribute('lang'))==='fa'?'en':'fa';
 await page.locator('[data-ae-language="'+next+'"]').click();
 await expect(page.locator('[data-onboarding-step]').nth(1)).toBeVisible();
 await expect(page.locator('[name="cuisine"]')).toHaveValue('Kebab');
 await page.locator('#onboardingPrev').click();
 await expect(page.locator('[name="province"]')).toHaveValue('balkh');
});
