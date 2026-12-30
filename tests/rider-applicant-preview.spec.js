const {test,expect}=require('@playwright/test');
const fs=require('node:fs');const path=require('node:path');
for(const [lang,width,height] of [['fa',390,844],['en',1366,900]]){
 test('sample-only private applicant journey '+lang,async({page})=>{
  const external=[];await page.route('**/*',route=>{const url=new URL(route.request().url());if(!['localhost','127.0.0.1'].includes(url.hostname)){external.push(url.href);return route.abort();}return route.continue();});
  await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),lang);
  await page.setViewportSize({width,height});await page.goto('/rider?demo=1');
  await expect(page.locator('#raAuthForm')).toBeVisible();await expect(page.locator('#raPreviewBanner')).toBeVisible();
  await expect(page.locator('input[name=nationalIdNumber],input[type=file]')).toHaveCount(0);
  await page.locator('#raDemoStart').click();await expect(page).toHaveURL(/rider-application.html/);
  await expect(page.locator('#raProfileShell')).toBeVisible();await expect(page.locator('[data-ra-panel="1"] input[name=nationalIdNumber]')).toHaveValue('DEMO-0000');
  // Save each private section, no external communications.
  for(let i=1;i<=3;i++){await expect(page.locator('[data-ra-panel="'+i+'"]')).toBeVisible();await page.locator('#raNext').click();}
  await expect(page.locator('[data-ra-panel="4"]')).toBeVisible();await expect(page.locator('.ra-file-label:visible')).toHaveCount(0);
  for(const key of ['profile_photo','national_id_front','driving_license_front']){
    await page.locator('[data-doc="'+key+'"] .ra-doc-actions button').first().click();await expect(page.locator('[data-doc="'+key+'"] [data-doc-status]')).toContainText('sample-document.jpg');
  }
  await page.locator('#raNext').click();await expect(page.locator('[data-ra-panel="5"]')).toBeVisible();await expect(page.locator('#raSubmit')).toBeDisabled();
  await page.locator('#raDeclaration').check();await expect(page.locator('#raSubmit')).toBeEnabled();await page.locator('#raSubmit').click();
  await expect(page.locator('#raSubmittedReference')).toHaveText('DEMO-AER-001');await expect(page.locator('#raSubmittedPanel')).toBeVisible();await expect(page.locator('#raProfileShell')).toBeHidden();await expect(page.locator('#raAdminDemo')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(external.filter(u=>u.includes('api/trpc/riderApplicant'))).toEqual([]);
  await page.locator('#raLogout').click();await expect(page.locator('#raAuthForm')).toBeVisible();
 });
}
test('public account page contains no identity-document or vehicle form, and sign-in is separate',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/rider');await expect(page.locator('#raAuthForm input[name=email]')).toBeVisible();
 await expect(page.locator('input[name=nationalIdNumber],input[name=vehiclePlate],input[type=file]')).toHaveCount(0);
 await page.locator('[data-auth-mode=login]').click();await expect(page.locator('#raRegisterName')).toBeHidden();
 await page.locator('#raRecover').click();await expect(page.locator('#raPasswordRow')).toBeHidden();
 await page.goto('/rider-application.html');await expect(page).toHaveURL(/\/rider\?signin=1/);
});
test('candidate production client calls scoped API and never persists applicant identity fields or files',async({page})=>{
 const root=path.join(__dirname,'..');let draft={},docs=[],token='synthetic-rider-token',submitted=false,seen=[];
 const mimeTypes={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
 await page.route('https://afghaneats.net/**',r=>{const u=new URL(r.request().url());let f=u.pathname==='/'?'index.html':u.pathname==='/rider'?'rider.html':u.pathname.slice(1);const full=path.resolve(root,f);if(!full.startsWith(root+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile())return r.fulfill({status:404,body:''});return r.fulfill({body:fs.readFileSync(full),contentType:mimeTypes[path.extname(full)]||'application/octet-stream'});});
 await page.route('https://afghaneats-api.onrender.com/**',r=>{const u=new URL(r.request().url()),method=u.pathname.split('.').pop(),data=r.request().method()==='POST'?(r.request().postDataJSON()?.json||{}):{};
  seen.push({method,auth:r.request().headers().authorization,input:data});
  let result={success:true};if(method==='availability')result={publicEnabled:true,pilotEnabled:false};if(method==='googleConfig')result={clientId:null};if(method==='register')result={token,emailVerified:false};if(method==='me')result={account:{email:'demo@example.invalid',name:'Demo',emailVerified:true},draft,documents:docs,missing:[],submitted:submitted?{reference:'AER-SYNTHETIC',status:'pending'}:null};
  if(method==='saveProfile')draft={...draft,...data};
  if(method==='uploadDocument')docs=docs.filter(x=>x.document_type!==data.documentType).concat({document_type:data.documentType,file_name:'synthetic.jpg',mime_type:'image/jpeg',file_size:8});
  if(method==='submit'){submitted=true;result={reference:'AER-SYNTHETIC',status:'pending'};}
  return r.fulfill({json:{result:{data:{json:result}}},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type'}});
 });
 await page.goto('https://afghaneats.net/rider');
 await page.locator('#raAuthForm [name=name]').fill('Synthetic applicant');await page.locator('#raAuthForm [name=email]').fill('demo@example.invalid');await page.locator('#raAuthForm [name=password]').fill('SyntheticPassword123');await page.locator('#raAuthSubmit').click();
 await expect(page.locator('#raProfileShell')).toBeVisible();await page.locator('[name=fullName]').fill('Synthetic applicant');await page.locator('[name=nationalIdNumber]').fill('DEMO-0001');await page.locator('#raSave').click();
 expect(seen.find(x=>x.method==='saveProfile')?.auth).toBe('Bearer '+token);expect(seen.find(x=>x.method==='saveProfile')?.input.nationalIdNumber).toBe('DEMO-0001');
 expect(await page.evaluate(()=>Object.values(localStorage).join(' '))).not.toContain('DEMO-0001');
 expect(await page.evaluate(()=>Object.values(sessionStorage).join(' '))).not.toContain('DEMO-0001');
 await page.locator('[data-ra-step="4"]').click();await expect(page.locator('[data-ra-panel="4"]')).toBeVisible();
 await page.locator('[data-file=profile_photo]').setInputFiles({name:'synthetic.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,224,0,1,2,3])});
 await expect(page.locator('[data-doc=profile_photo] [data-doc-status]')).toContainText('synthetic.jpg');
 const upload=seen.find(x=>x.method==='uploadDocument');expect(upload.auth).toBe('Bearer '+token);expect(upload.input.base64).toBeTruthy();
 expect(await page.evaluate(()=>Object.values(sessionStorage).join(' '))).not.toContain(upload.input.base64);
 await page.locator('[data-ra-step="5"]').click();await page.locator('#raDeclaration').check();await page.locator('#raSubmit').click();await expect(page.locator('#raSubmittedReference')).toHaveText('AER-SYNTHETIC');await expect(page.locator('#raAdminDemo')).toBeHidden();
});

test('production closed rider intake hides real form but keeps approved rider portal and legacy tracking',async({page})=>{
 const root=path.join(__dirname,'..'),seen=[];
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
 await page.route('https://afghaneats.net/**',r=>{const u=new URL(r.request().url()),f=u.pathname==='/rider'?'rider.html':u.pathname.slice(1),full=path.resolve(root,f);if(!full.startsWith(root+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile())return r.fulfill({status:404,body:''});return r.fulfill({body:fs.readFileSync(full),contentType:mime[path.extname(full)]||'application/octet-stream'});});
 await page.route('https://afghaneats-api.onrender.com/**',r=>{const method=new URL(r.request().url()).pathname.split('/').pop();seen.push([method,r.request().method()]);const result=method==='riderApplicant.availability'?{publicEnabled:false,pilotEnabled:false}:{};return r.fulfill({json:{result:{data:{json:result}}},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});});
 await page.goto('https://afghaneats.net/rider');
 await expect(page.locator('#raIntakeNotice')).toContainText('Rider registration is temporarily closed');
 await expect(page.locator('#raAuthForm')).toBeHidden();
 await expect(page.locator('a[href="/rider-portal.html"]').first()).toBeVisible();
 await expect(page.locator('#rider-tracking')).toBeVisible();
 expect(seen.some(([method,verb])=>method.startsWith('riderApplicant.')&&verb==='POST')).toBe(false);
});
