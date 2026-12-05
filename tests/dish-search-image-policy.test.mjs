import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const menuScript=read('../assets/menu-item-images.js'), searchScript=read('../assets/dish-search.js');
const manifest=JSON.parse(read('../data/menu-item-images.json'));
const directory=JSON.parse(read('../data/public-herat-directory.json'));
const venue=directory.find(x=>x.restaurant.id==='jumeirah-fast-food-herat');
const cake=venue.items.find(x=>x.name==='Jumeirah Special Cake');
const croissant=venue.items.find(x=>x.name==='Special Croissant');
function setup(query,{api=[],lang='en',manifestResponse=manifest,photos=true,search=true}={}){
 let menuHooks=0;
 const realMenu=()=>null;
 const input={value:query},result={hidden:true,innerHTML:'',setAttribute(){}};
 const context={AbortController, URL, URLSearchParams,setTimeout,clearTimeout,console:{warn(){}},getMenu:realMenu,restaurants:[{...venue.restaurant,_items:venue.items}],localStorage:{getItem:()=>lang}, AFGHAN_EATS_CONFIG:{apiBaseUrl:'https://afghan-eats.invalid'},
 isCustomerVisibleRestaurant:()=>true,aeNormalizeFoodSearch:q=>String(q).toLowerCase().trim(),aeNormalizeDiscoveryText:q=>q,
 document:{currentScript:{hasAttribute:x=>x==='data-search-menu-images'},getElementById:id=>id==='search'?input:id==='dishResults'?result:null,addEventListener(){menuHooks++}},
 fetch:async url=>url.startsWith('/data/')?{ok:!!manifestResponse,json:async()=>typeof manifestResponse==='function'?await manifestResponse():manifestResponse}:typeof api==='function'?await api(url):{ok:true,json:async()=>api}};
 context.window=context;vm.createContext(context);if(photos)vm.runInContext(menuScript,context);if(search)vm.runInContext(searchScript,context);
 return {context,result,input,realMenu,getHooks:()=>menuHooks};
}
test('empty API uses exact seed cake text-only and croissant overlay', async()=>{
 const c=setup('Jumeirah Special Cake');
 await c.context.AfghanEatsDishSearch.runSearch();
 assert.match(c.result.innerHTML,/Jumeirah Special Cake/);
 assert.match(c.result.innerHTML,/؋ 120/);
 assert.match(c.result.innerHTML,/restaurant\.html\?id=jumeirah-fast-food-herat/);
 assert.doesNotMatch(c.result.innerHTML,/<img|mizban/i);
 const p=setup('Special Croissant',{lang:'fa'});
 await p.context.AfghanEatsDishSearch.runSearch();
 assert.match(p.result.innerHTML,/jumeirah-branded-evidence-special-croissant\.webp/);
 assert.match(p.result.innerHTML,/تصویر ساخته‌شده با هوش مصنوعی/);
 assert.doesNotMatch(p.result.innerHTML,/mizban/i);
 assert.equal(p.context.getMenu,p.realMenu);
 assert.equal(p.getHooks(),1); // Only dish-search, not the menu-card error handler.
});
test('API result respects canonical ID guard and a replacement owner image wins',async()=>{
 const x=setup('Special Croissant',{api:[{...croissant,restaurant:{id:venue.restaurant.id},restaurantName:venue.restaurant.name}]});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.match(x.result.innerHTML,/jumeirah-branded-evidence-special-croissant/);
 assert.match(x.result.innerHTML,/AI-generated illustration/);
 const u=setup('Special Croissant',{api:[{...croissant,image_url:'https://photos.example.test/jumeirah-croissant.webp',restaurant_id:venue.restaurant.id}]});
 await u.context.AfghanEatsDishSearch.runSearch();
 assert.match(u.result.innerHTML,/photos\.example\.test\/jumeirah-croissant/);
 assert.doesNotMatch(u.result.innerHTML,/jumeirah-branded-evidence/);
 assert.doesNotMatch(u.result.innerHTML,/AI-generated illustration/);
});
test('reviewed pizzas and Qabeli are labelled in search without overriding newer owner photos',async()=>{
 for(const [restaurant_id,id,name,asset] of [
  ['3468d9fe-52be-41a5-9a24-8b0279cb4ff8','cd2a88c8-b464-495c-b39b-45cee1c4207d','Chef Special Pizza','istanbul-chef-special-reviewed.webp'],
  ['3468d9fe-52be-41a5-9a24-8b0279cb4ff8','dad74a17-b40c-44b8-874e-3cef39daeda0','Mixed Family Pizza','istanbul-mixed-family-reviewed.webp'],
  ['fe1d445c-0f51-4236-93f5-d552a94badcf','93f11523-b54f-400b-b4d0-cc879cd54bc3','Qabeli Palaw (Single)','mahtab-qabeli-single-reviewed.webp']
 ]){
  const row={id,name,restaurant_id,price:200};
  const x=setup(name,{api:[row]}); await x.context.AfghanEatsDishSearch.runSearch();
  assert(x.result.innerHTML.includes(asset));
  assert.match(x.result.innerHTML,/AI-generated illustration/);
  const u=setup(name,{api:[{...row,image_url:'https://photos.example.test/new-owner.webp'}]});
  await u.context.AfghanEatsDishSearch.runSearch();
  assert.match(u.result.innerHTML,/new-owner\.webp/);
  assert.doesNotMatch(u.result.innerHTML,/AI-generated illustration/);
 }
});
test('failed manifest and missing policy do not leak raw app pictures or generic serving fallback',async()=>{
 for(const opts of [{manifestResponse:null},{photos:false}]){
  const x=setup('Special Croissant',opts);await x.context.AfghanEatsDishSearch.runSearch();
  assert.match(x.result.innerHTML,/Special Croissant/);
  assert.doesNotMatch(x.result.innerHTML,/<img|mizban/i);
 }
 for(const image_url of ['https://tr.loqma.delivery/dish/x.webp','//mizbanapp.com/dish/x.webp','/assets/menu-item-images/serving-reference.webp','javascript:alert(1)']){
  const row={...cake,image_url,restaurant_id:venue.restaurant.id}, x=setup('Jumeirah Special Cake',{api:[row]});
  await x.context.AfghanEatsDishSearch.runSearch(); assert.doesNotMatch(x.result.innerHTML,/<img/i);
 }
});

test('an older query cannot replace the current dish when the image policy finishes loading',async()=>{
 let resolveManifest, startLoad;
 const manifestStarted=new Promise(r=>{startLoad=r});
 const prepared=new Promise(r=>{resolveManifest=r});
 const x=setup('Jumeirah Special Cake',{manifestResponse:()=>{startLoad();return prepared}});
 const earlier=x.context.AfghanEatsDishSearch.runSearch();
 await manifestStarted;
 x.input.value='Special Croissant';
 const later=x.context.AfghanEatsDishSearch.runSearch();
 resolveManifest(manifest);
 await Promise.all([earlier,later]);
 assert.match(x.result.innerHTML,/Special Croissant/);
 assert.match(x.result.innerHTML,/jumeirah-branded-evidence-special-croissant/);
 assert.doesNotMatch(x.result.innerHTML,/Jumeirah Special Cake/);
});
