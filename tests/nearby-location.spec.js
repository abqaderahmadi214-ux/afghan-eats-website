const {test,expect}=require('@playwright/test');
const listing=(id,name,phone,location)=>({id,name,name_dari:name,phone,location,city:'Herat',status:'active',listing_mode:'directory',public_menu_item_count:3});
const known=(lat,lng)=>({lat,lng,accuracy:'verified',coordinate_provenance:'owner_supplied'});
const rows=[listing('far','A Far','0792111111',known(34.36,62.22)),listing('unknown','B Unknown','0792222222',{lat:34.348,lng:62.208,accuracy:'verified',verification_source:'manual'}),listing('near','Z Near','0792333333',known(34.349,62.209)),listing('osm','Exact Venue','0792444444',null),listing('ambiguous','Exact Venue Other','0792444444',null)];
const osm={license:'https://opendatacommons.org/licenses/odbl/1-0/',data:[{source_key:'osm:node:123',source_url:'https://www.openstreetmap.org/node/123',independent_data:{name:'Exact Venue',phone:'+93792444444',lat:34.35,lng:62.21}}]};
async function setup(page){
 for(const f of ['fallback-restaurants.json','public-herat-directory.json','researched-herat-restaurants.json']) await page.route('**/data/'+f,r=>r.fulfill({json:[]}));
 await page.route('https://afghaneats-api.onrender.com/**',r=>{const path=new URL(r.request().url()).pathname.split('/').pop(),data=path==='platform.publicStatus'?{orderingEnabled:false,banner:null,incidents:[]}:path==='restaurants.list'?rows:path==='restaurantDiscoveryAgent.osmSources'?osm:[];return r.fulfill({json:{result:{data:{json:data}}},headers:{'Access-Control-Allow-Origin':'*'}})});
}
for(const lang of ['en','fa'])test('optional first visit location and actual nearest directory ordering '+lang,async({page,context})=>{
 await setup(page);await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),lang);
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:34.348123,longitude:62.208123,accuracy:100});
 await page.goto('/');await expect(page.locator('[data-ae-location-welcome]')).toBeVisible();await expect(page.locator('#homeRestaurants')).toHaveCount(0);await expect(page.locator('.herat-kicker,.ae-launch-coverage')).toHaveCount(0);
 expect(await page.evaluate(()=>sessionStorage.getItem('ae_nearby_session_v1'))).toBeNull();
 const seen=[];page.on('request',r=>seen.push(r.url()+' '+(r.postData()||'')));
 await page.locator('[data-ae-location-use]').click();await expect(page.locator('[data-ae-location-status]')).toContainText(lang==='fa'?'موقعیت انتخاب شد':'Location selected');
 expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('ae_nearby_session_v1')))).toEqual({lat:34.348,lng:62.208,accuracyM:100});
 await page.locator('#aeAllRestaurants').click();await expect(page.locator('#sort')).toHaveValue('distance');
 await expect(page.locator('#restaurantGrid .restaurant-card').first()).toContainText('Z Near');
 await expect(page.locator('#restaurantGrid .restaurant-card').nth(1)).toContainText('Exact Venue');
 await expect(page.locator('#restaurantGrid .restaurant-card').nth(2)).toContainText('A Far');
 await expect(page.locator('#restaurantGrid .restaurant-card')).toHaveCount(5);
 expect(seen.every(s=>!s.includes('34.348123')&&!s.includes('62.208123')&&!s.includes('34.348')&&!s.includes('62.208'))).toBeTruthy();
 await page.locator('[data-ae-location-clear]').click();await expect(page.locator('#sort')).toHaveValue('recommended');expect(await page.evaluate(()=>sessionStorage.getItem('ae_nearby_session_v1'))).toBeNull();
 await expect(page.locator('body')).toHaveAttribute('data-ordering-available','false');
});
test('permission denial and manual browsing remain available',async({page})=>{
 await setup(page);await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,fail)=>fail({code:1})}}));
 await page.goto('/');await page.locator('[data-ae-location-use]').click();await expect(page.locator('[data-ae-location-status]')).toContainText('not shared');expect(await page.evaluate(()=>sessionStorage.getItem('ae_nearby_session_v1'))).toBeNull();
 await page.locator('#aeHomeArea').fill('Jebrael');await page.locator('#aeHomeAreaSubmit').click();await expect(page).toHaveURL(/area=Jebrael/);await expect(page.locator('#aeLocationArea')).toHaveValue('Jebrael');
});
test('outside service area never claims nearby Herat restaurants',async({page,context})=>{
 await setup(page);await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:34.55,longitude:69.15});await page.goto('/');await page.locator('[data-ae-location-use]').click();await expect(page.locator('[data-ae-location-status]')).toContainText('outside');await page.locator('#aeAllRestaurants').click();await expect(page.locator('#sort')).toHaveValue('recommended');await expect(page.locator('#sort option[value=distance]')).toHaveJSProperty('disabled',true);await expect(page.locator('#restaurantGrid .restaurant-card')).toHaveCount(5);
});

test('Not now invalidates an already pending location callback',async({page})=>{
 await setup(page);
 await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok)=>{window.deliverLatePosition=()=>ok({coords:{latitude:34.348123,longitude:62.208123,accuracy:100}})}}}));
 await page.goto('/');await page.locator('[data-ae-location-use]').click();
 await expect(page.locator('[data-ae-location-status]')).toContainText('Waiting for your permission');
 await page.locator('[data-ae-location-skip]').click();await page.evaluate(()=>window.deliverLatePosition());
 expect(await page.evaluate(()=>sessionStorage.getItem('ae_nearby_session_v1'))).toBeNull();
 await expect(page.locator('[data-ae-location-status]')).toBeHidden();
 await expect(page.locator('[data-ae-location-use]')).toBeEnabled();
});
test('low-accuracy device location keeps manual and full-list browsing without ranking',async({page,context})=>{
 await setup(page);await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:34.348,longitude:62.208,accuracy:5000});
 await page.goto('/');await page.locator('[data-ae-location-use]').click();await expect(page.locator('[data-ae-location-status]')).toContainText('too approximate');
 await page.locator('#aeAllRestaurants').click();await expect(page.locator('#sort')).toHaveValue('recommended');await expect(page.locator('#sort option[value=distance]')).toHaveJSProperty('disabled',true);await expect(page.locator('#restaurantGrid .restaurant-card')).toHaveCount(5);
});
