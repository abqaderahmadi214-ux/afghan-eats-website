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
function setup(query,{api=[],lang='en',manifestResponse=manifest,photos=true,search=true,snapshotResponse=null,restaurantRows=null,trpcQuery=null}={}){
 const menuHooks=[];
 const realMenu=()=>null;
 const input={value:query},result={hidden:true,innerHTML:'',setAttribute(){}};
 const context={AbortController, URL, URLSearchParams,setTimeout,clearTimeout,console:{warn(){}},getMenu:realMenu,restaurants:restaurantRows||[{...venue.restaurant,_items:venue.items}],trpcQuery,localStorage:{getItem:()=>lang}, AFGHAN_EATS_CONFIG:{apiBaseUrl:'https://afghan-eats.invalid'},
 isCustomerVisibleRestaurant:()=>true,aeNormalizeFoodSearch:q=>String(q).toLowerCase().trim(),aeNormalizeDiscoveryText:q=>q,
 document:{currentScript:{hasAttribute:x=>x==='data-search-menu-images'},getElementById:id=>id==='search'?input:id==='dishResults'?result:null,addEventListener(type){menuHooks.push(type)}},
 fetch:async url=>url.includes('public-dish-search-index.json')?{ok:!!snapshotResponse,json:async()=>snapshotResponse}:url.startsWith('/data/')?{ok:!!manifestResponse,json:async()=>typeof manifestResponse==='function'?await manifestResponse():manifestResponse}:typeof api==='function'?await api(url):{ok:true,json:async()=>api}};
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

const snapshot=JSON.parse(read('../data/public-dish-search-index.json'));
snapshot.verifiedAt=new Date().toISOString();
const charId='char-fasl-food-complex',char=snapshot.restaurants[charId];
const foodboxId='e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2',foodbox=snapshot.restaurants[foodboxId];
function currentRow(id,entry,override={}) {return {id,name:entry.name,public_menu_item_count:entry.listedCount,updated_at:entry.restaurantUpdatedAt,_browse_menu_preview:entry.route==='restaurants.getBrowseMenu',_items:[{id:'obsolete-pizza',name:'Chicken Pizza',price:1}],...override};}
test('public menu search index matches 16 current public menus and restores only exact approved photos without signed source URLs',()=>{
 assert.equal(Object.keys(snapshot.restaurants).length,16);
 assert.equal(Object.values(snapshot.restaurants).reduce((n,r)=>n+r.items.length,0),990);
 assert.doesNotMatch(JSON.stringify(snapshot),/token=|image_url/);
 const imagePolicy=setup('').context.AfghanEatsSearchDishImages;
 let approved=0,held=0;
 for(const [id,menu] of Object.entries(snapshot.restaurants)){
  for(const item of menu.items){
   const result=imagePolicy.selectSnapshot(item,id,manifest);
   if(manifest.restaurants[id].items[item.id]){assert.equal(result.src,manifest.restaurants[id].items[item.id].src,item.id);approved++}
   else {assert.equal(result.src,'',item.id);held++}
  }
 }
 assert.equal(approved,839);assert.equal(held,151);
});
test('current Char Fasl and Food Box search returns actual variants and approved image, not old seed IDs or guessed matches',async()=>{
 const box=currentRow(foodboxId,foodbox),r=currentRow(charId,char);
 const x=setup('Pizza',{snapshotResponse:snapshot,restaurantRows:[r,box]});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.doesNotMatch(x.result.innerHTML,/obsolete-pizza|charfasl-chicken-mushroom-pizza|charfasl-party-pizza/);
 assert.match(x.result.innerHTML,/Party Pizza \(Small\)/);
 assert.match(x.result.innerHTML,/Steak Pizza \(Small\)/);
 assert.match(x.result.innerHTML,/data-menu-photo/);
 const f=setup('Food Box Special Pizza',{snapshotResponse:snapshot,restaurantRows:[box]});
 await f.context.AfghanEatsDishSearch.runSearch();
 assert.equal((f.result.innerHTML.match(/dish-result-card/g)||[]).length,3);
 assert.equal((f.result.innerHTML.match(/data-menu-photo/g)||[]).length,3);
 assert.match(f.result.innerHTML,/cffe81ce-87e4-4a8a-804d-1992cd7bbe72/);
 assert.doesNotMatch(f.result.innerHTML,/foodbox-special-pizza/);
});
test('changed public menu count uses the same browse API as detail and never old seed or mismatched photo',async()=>{
 const calls=[];
 const row=currentRow(charId,char,{public_menu_item_count:char.listedCount+1});
 const x=setup('Pizza',{snapshotResponse:snapshot,restaurantRows:[row],trpcQuery:async (path,input)=>{calls.push([path,input]);return {items:[{id:'fresh-pizza',name:'Fresh Pizza',price:211}]}}});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],'restaurants.getBrowseMenu');assert.equal(calls[0][1].restaurantId,charId);
 assert.match(x.result.innerHTML,/Fresh Pizza/);assert.doesNotMatch(x.result.innerHTML,/obsolete-pizza|Party Pizza/);
});
test('source baseline mismatches and cross-restaurant identities never attach a snapshot photo',()=>{
 const photo=setup('').context.AfghanEatsSearchDishImages,item=foodbox.items.find(x=>x.id==='cffe81ce-87e4-4a8a-804d-1992cd7bbe72');
 assert(photo.selectSnapshot(item,foodboxId,manifest).src);
 for(const bad of [{...item,name:'Wrong pizza'},{...item,photoBaseline:{path:'/wrong',fingerprint:'wrong'}}])assert.equal(photo.selectSnapshot(bad,foodboxId,manifest).src,'');
 assert.equal(photo.selectSnapshot(item,charId,manifest).src,'');
});

test('stale snapshot falls back to the current public menu even if the count is unchanged',async()=>{
 const stale={...snapshot,verifiedAt:'2000-01-01T00:00:00Z'};
 const row=currentRow(foodboxId,foodbox);const calls=[];
 const x=setup('Pizza',{snapshotResponse:stale,restaurantRows:[row],trpcQuery:async(path,input)=>{calls.push([path,input]);return {items:[{id:'new-pizza',name:'New Pizza',price:500}]}}});
 await x.context.AfghanEatsDishSearch.runSearch();
 assert.equal(calls.length,1);assert.equal(calls[0][0],'restaurants.getMenu');
 assert.match(x.result.innerHTML,/New Pizza/);assert.doesNotMatch(x.result.innerHTML,/Food Box Special Pizza|obsolete-pizza/);
});
