const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const pathModule=require('node:path');
const preview='https://deploy-preview-267--afghaneats.netlify.app';
const api='https://afghaneats-api.onrender.com';
const envelope=json=>({result:{data:{json}}});
const departments=['groceries','health-beauty','convenience','gifts','electronics','pet-supplies'];
async function isolatedPreview(page){
 const forbidden=[];
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.origin===preview){
   const root=pathModule.resolve(__dirname,'..');
   let file=pathModule.join(root,decodeURIComponent(u.pathname));
   if(!pathModule.extname(file)) file+='.html';
   if(fs.existsSync(file)&&fs.statSync(file).isFile()) return r.fulfill({path:file});
   return r.fulfill({status:404,body:''});
  }
  if(u.origin===api){
   if(path.endsWith('departmentRetail.departmentGates'))return r.fulfill({json:envelope(departments.map(department_key=>({department_key,applications_open:true}))),headers:{'Access-Control-Allow-Origin':'*'}});
   if(path.endsWith('operations.claimableRestaurants'))return r.fulfill({json:envelope([{id:'demo',name:'Synthetic restaurant',claimable:true}]),headers:{'Access-Control-Allow-Origin':'*'}});
   if(r.request().method()!=='GET'||/applicationStatus|restaurantClaimStatus/i.test(path))forbidden.push(path);
  }
  return r.abort();
 });
 return forbidden;
}
async function basic(page,scope=''){
 for(const [name,value] of Object.entries({restaurantName:'Synthetic Restaurant',ownerName:'Test Owner',phone:'+93700000000',email:'synthetic@example.invalid',district:'District 3',address:'Synthetic address'}))await page.locator(scope+' [name="'+name+'"]').fill(value);
 await page.locator(scope+' [name="province"]').selectOption('kabul');
}
test('direct and guided preview submissions never transmit application details',async({page})=>{
 const forbidden=await isolatedPreview(page);
 await page.goto(preview+'/partner-application');
 await basic(page,'#apply');
 await page.locator('#apply button[type=submit]').click();
 await expect(page.locator('#partnerResult')).toContainText('No actual application');
 await page.goto(preview+'/partner-onboarding');
 await expect(page.locator('#guidedPreviewSafety')).toBeVisible();
 await basic(page);
 await page.locator('#onboardingNext').click();
 await page.locator('[name=cuisine]').fill('Kebab');
 await page.locator('[name=menuItems]').fill('Sample menu');
 await page.locator('#onboardingNext').click();
 await page.locator('[name=deliveryZones]').fill('Sample district');
 await page.locator('#onboardingNext').click();
 await page.locator('[name=payoutName]').fill('Synthetic Contact');
 await page.locator('[name=payoutPhone]').fill('+93700000000');
 await page.locator('#onboardingSubmit').click();
 await expect(page.locator('#partnerOnboardingResult')).toContainText('No application or personal information');
 expect(forbidden).toEqual([]);
});
test('retail preview blocks submission, status and resend even with an open gate',async({page})=>{
 const forbidden=await isolatedPreview(page);
 await page.goto(preview+'/department-partner?department=groceries');
 await expect(page.locator('#retailPreviewSafety')).toBeVisible();
 await expect(page.locator('#application-fields')).toBeEnabled();
 for(const [name,value] of Object.entries({businessName:'Synthetic Shop',ownerName:'Test Owner',phone:'+93700000000',email:'synthetic@example.invalid',district:'District 3',address:'Synthetic address',productSummary:'Sample groceries'}))await page.locator('#department-interest-form [name="'+name+'"]').fill(value);
 await page.locator('#department-interest-form [name="province"]').selectOption('balkh');
 await page.locator('[name=understandsPaused]').check();
 await page.locator('#application-submit').click();
 await expect(page.locator('#application-result')).toContainText('Review preview only');
 await page.locator('#application-status').evaluate(e=>e.open=true);
 await page.locator('#status-lookup-form [name=reference]').fill('AED-DEMO-001');
 await page.locator('#status-lookup-form [name=email]').fill('synthetic@example.invalid');
 await page.locator('#status-lookup-form button[type=submit]').click();
 await expect(page.locator('#status-result')).toContainText('Review preview only');
 await expect(page.locator('#resend-verification')).toBeHidden();
 await page.locator('#resend-verification').evaluate(e=>e.click());
 await expect(page.locator('#status-result')).toContainText('Review preview only');
 expect(forbidden).toEqual([]);
});
test('restaurant claim preview blocks private status and submission RPCs',async({page})=>{
 const forbidden=await isolatedPreview(page);
 await page.goto(preview+'/claim?restaurant=demo');
 await expect(page.locator('#claimPreviewSafety')).toBeVisible();
 const error=await page.evaluate(async()=>{
  const results=[];
  for(const action of [()=>claimMutation('operations.applyRestaurantClaim',{name:'Synthetic'}),()=>claimQuery('operations.restaurantClaimStatus',{reference:'SYNTHETIC'})]){
   try{await action();results.push('unexpected success')}catch(e){results.push(e.message)}
  }
  return results;
 });
 expect(error).toEqual([expect.stringContaining('Review preview only'),expect.stringContaining('Review preview only')]);
 expect(forbidden).toEqual([]);
});
