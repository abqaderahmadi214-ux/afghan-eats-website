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
 const menuHooks=[];
 const realMenu=()=>null;
 const input={value:query},result={hidden:true,innerHTML:'',setAttribute(){}};
 const context={AbortController, URL, URLSearchParams,setTimeout,clearTimeout,console:{warn(){}},getMenu:realMenu,restaurants:[{...venue.restaurant,_items:venue.items}],localStorage:{getItem:()=>lang}, AFGHAN_EATS_CONFIG:{apiBaseUrl:'https://afghan-eats.invalid'},
 isCustomerVisibleRestaurant:()=>true,aeNormalizeFoodSearch:q=>String(q).toLowerCase().trim(),aeNormalizeDiscoveryText:q=>q,
 document:{currentScript:{hasAttribute:x=>x==='data-search-menu-images'},getElementById:id=>id==='search'?input:id==='dishResults'?result:null,addEventListener(type){menuHooks.push(type)}},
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
 assert.equal(manifest.restaurants[venue.restaurant.id].held_items[cake.id].reason,'no_specific_photo');
 assert.equal(manifest.restaurants[venue.restaurant.id].items[cake.id],undefined);
 assert.doesNotMatch(c.result.innerHTML,/<img|jumeirah-fast-food-jumeirah-special-cake\.webp/);
 assert.doesNotMatch(c.result.innerHTML,/mizban|data-representative-search-note/i);
 const p=setup('Special Croissant',{lang:'fa'});
 await p.context.AfghanEatsDishSearch.runSearch();
 assert.match(p.result.innerHTML,/jumeirah-fast-food-special-croissant\.webp/);
 assert.doesNotMatch(p.result.innerHTML,/mizban/i);
 assert.match(p.result.innerHTML,/برخی عکس‌ها نمونهٔ غذا هستند/);
 assert.equal((p.result.innerHTML.match(/data-representative-search-note/g)||[]).length,1);
 assert.equal(p.context.getMenu,p.realMenu);
 assert.deepEqual(p.getHooks().sort(),['DOMContentLoaded','load']); // Search plus shared mask-load safety, not the menu-card error handler.
});
test('local seed result renders the manifest photo; remote API rows are ignored (local-only search)',async()=>{
 const x=setup('Special Croissant',{api:[{...croissant,restaurant:{id:venue.restaurant.id},restaurantName:venue.restaurant.name}]});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.match(x.result.innerHTML,/jumeirah-fast-food-special-croissant/);
 assert.match(x.result.innerHTML,/Some dish photos are representative; actual servings may differ/);
 const u=setup('Special Croissant',{api:[{...croissant,image_url:'https://photos.example.test/jumeirah-croissant.webp',restaurant_id:venue.restaurant.id}]});
 await u.context.AfghanEatsDishSearch.runSearch();
 assert.doesNotMatch(u.result.innerHTML,/photos\.example\.test/i);
 assert.match(u.result.innerHTML,/jumeirah-fast-food-special-croissant/);
});
test('failed manifest and missing policy do not leak raw app pictures or generic serving fallback',async()=>{
 for(const opts of [{manifestResponse:null},{photos:false}]){
  const x=setup('Special Croissant',opts);await x.context.AfghanEatsDishSearch.runSearch();
  assert.match(x.result.innerHTML,/Special Croissant/);
  assert.doesNotMatch(x.result.innerHTML,/<img|mizban|data-representative-search-note/i);
 }
 const src=read('../assets/dish-search.js');
 assert.doesNotMatch(src,/\/api\/dishes/); // Phase 6: dish search is local-only; the dead /api/dishes route is never called.
});

test('a repeated search recovers after a temporary manifest failure without exposing the raw image',async()=>{
 let calls=0;
 const x=setup('Special Croissant',{manifestResponse:()=>++calls===1?null:manifest});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.match(x.result.innerHTML,/Special Croissant/);
 assert.doesNotMatch(x.result.innerHTML,/<img|mizban/i);
 assert.equal(calls,1);
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.match(x.result.innerHTML,/\/assets\/menu-item-images\/hd\/jumeirah-fast-food-special-croissant\.webp/);
 assert.doesNotMatch(x.result.innerHTML,/mizban/i);
 assert.equal(calls,2);
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.equal(calls,2);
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
 assert.match(x.result.innerHTML,/jumeirah-fast-food-special-croissant/);
 assert.doesNotMatch(x.result.innerHTML,/Jumeirah Special Cake/);
});

test('search disclosure is absent when a mapped item has an original restaurant photo',async()=>{
 const actual=JSON.parse(JSON.stringify(manifest));
 actual.restaurants[venue.restaurant.id].items[croissant.id].kind='original';
 const x=setup('Special Croissant',{manifestResponse:actual});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.match(x.result.innerHTML,/<img/);
 assert.doesNotMatch(x.result.innerHTML,/data-representative-search-note/);
});
