const {test,expect}=require('@playwright/test');
const snapshot=require('../data/public-dish-search-index.json');
const manifest=require('../data/menu-item-images.json');
const charId='char-fasl-food-complex',foodId='e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2';
const fixtures=[charId,foodId].map(id=>{
 const menu=snapshot.restaurants[id];return {id,slug:id,name:menu.name,status:'active',is_provisional:true,is_verified_listing:false,city:'Herat',has_delivery:false,has_takeaway:false,public_menu_item_count:menu.listedCount,updated_at:menu.restaurantUpdatedAt};
});
const envelope=json=>({result:{data:{json}}});
test('mobile search uses current exact dish identities and verified images for Char Fasl and Food Box',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const writes=[];
 await page.route('**/data/public-dish-search-index.json?*',r=>r.fulfill({json:{...snapshot,verifiedAt:new Date().toISOString()}}));
 await page.route('**/api/trpc/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET')writes.push(path);
  let data=[];
  if(path.endsWith('restaurants.list'))data=fixtures;
  else if(path.endsWith('restaurants.listBrowsePreviews'))data=[{id:charId,menu_item_count:snapshot.restaurants[charId].listedCount}];
  else if(path.endsWith('platform.publicStatus'))data={orderingEnabled:false};
  else if(path.endsWith('restaurants.getMenu')||path.endsWith('restaurants.getBrowseMenu')) {
   // Search is designed to use the exact current static snapshot here, not
   // an obsolete seed or a network fan-out; an unexpected request should fail.
   return r.fulfill({status:503,json:{error:{message:'unexpected live menu request'}}});
  }
  return r.fulfill({json:envelope(data)});
 });
 await page.goto('/restaurants?q=Food%20Box%20Special%20Pizza');
 const box=page.locator('#dishResults .dish-result-card[href*="'+foodId+'"]');
 await expect(box).toHaveCount(3);
 const ids=snapshot.restaurants[foodId].items.filter(x=>x.name.startsWith('Food Box Special Pizza'));
 for(const item of ids){
  const card=box.filter({has:page.locator('h3',{hasText:item.name})});
  await expect(card).toHaveAttribute('href',new RegExp('dish='+item.id));
  const img=card.locator('img');await expect(img).toHaveAttribute('src',manifest.restaurants[foodId].items[item.id].src);
  await img.scrollIntoViewIfNeeded();await expect.poll(()=>img.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
 }
 await page.locator('#search').fill('Chicken Pizza');
 const char=page.locator('#dishResults .dish-result-card[href*="'+charId+'"]');
 // May have a load-more button before this restaurant, so show remaining results.
 while(await page.locator('#dishResults [data-dish-load-more]').isVisible())await page.locator('#dishResults [data-dish-load-more]').click();
 await expect(char.filter({hasText:'Chicken Pizza (Small)'})).toHaveCount(1);
 await expect(char.filter({hasText:'Chicken Pizza (Big)'})).toHaveCount(1);
 const small=char.filter({hasText:'Chicken Pizza (Small)'});
 await expect(small.locator('img')).toHaveAttribute('src',manifest.restaurants[charId].items['6288a832-db47-41c8-9c42-5a487730ea48'].src);
 await expect(char.locator('[href*="charfasl-chicken-mushroom-pizza"]')).toHaveCount(0);
 await page.locator('#search').fill('Four Seasons Special Pizza');
 const held=page.locator('#dishResults .dish-result-card[href*="'+charId+'"]');
 await expect(held).toHaveCount(2);
 await expect(held.locator('img')).toHaveCount(0);
 expect(writes).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});

test('expired menu snapshot renders reviewed photos immediately and labels partial network failures',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const stale={...snapshot,verifiedAt:new Date(Date.now()-25*3600000).toISOString()};
 await page.route('**/data/public-dish-search-index.json?*',r=>r.fulfill({json:stale}));
 let unblock,started=0;const waiting=new Promise(resolve=>unblock=resolve);
 const missing={id:'unavailable-active-test',status:'active',name:'Unreachable Kitchen',city:'Herat',public_menu_item_count:2,updated_at:'2026-12-30T00:00:00Z'};
 const extra=Array.from({length:4},(_,i)=>({...missing,id:'slower-active-'+i,name:'Slower Kitchen '+i}));
 await page.route('**/api/trpc/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  let data=[];
  if(path.endsWith('restaurants.list'))data=[...fixtures,missing,...extra];
  else if(path.endsWith('restaurants.listBrowsePreviews'))data=[{id:charId,menu_item_count:snapshot.restaurants[charId].listedCount}];
  else if(path.endsWith('platform.publicStatus'))data={orderingEnabled:false};
  else if(path.endsWith('restaurants.getMenu')||path.endsWith('restaurants.getBrowseMenu')){
   started++;await waiting;
   const id=JSON.parse(new URL(r.request().url()).searchParams.get('input')).json.restaurantId;
   if(id===foodId){data={items:snapshot.restaurants[id].items.map(({photoBaseline,...item})=>({...item,image_url:null}))};}
   else return r.fulfill({status:503,json:{error:{json:{message:'temporary unavailable'}}}});
  }
  return r.fulfill({json:envelope(data)});
 });
 try{
  await page.goto('/restaurants?q=Food%20Box%20Special%20Pizza');
  const box=page.locator('#dishResults .dish-result-card[href*="'+foodId+'"]');
  await expect(box).toHaveCount(3,{timeout:5000});
  await expect(page.locator('[data-dish-search-freshness]')).toContainText('Checking current menus');
  const first=box.first().locator('img');await first.scrollIntoViewIfNeeded();await expect.poll(()=>first.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
  expect(started).toBeLessThanOrEqual(4);
  await box.first().evaluate(el=>el.dataset.stableCard='yes');
  // The actual user can already see the verified food while network requests are held.
  unblock();
  await expect(page.locator('[data-dish-search-freshness]')).toContainText('Some menus could not refresh');
  await expect(box).toHaveCount(3);
  await expect(box.locator('img')).toHaveCount(3);
  await expect(box.first()).toHaveAttribute('data-stable-card','yes');
  await page.locator('#search').fill('Not a real match 000');
  await expect(page.locator('[data-dish-search-freshness]')).toContainText(/Checking current menus|Some menus could not refresh/);
  await expect(page.locator('#dishResults')).not.toContainText('No matching dishes');
 }finally{unblock();}
});
