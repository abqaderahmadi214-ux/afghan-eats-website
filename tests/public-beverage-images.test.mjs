import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {mergeBeverageImageManifest, snapshotDishSearchSelection}=require('../assets/menu-item-images.js');
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const ordinary=read('data/menu-item-images.json'), shared=read('data/public-beverage-image-manifest.json'), registry=read('data/public-beverage-registry.json');
const merged=mergeBeverageImageManifest(ordinary,shared);
test('11 standard products across exactly 23 restaurant scopes, no shared files in ordinary dish audit',()=>{
 assert.equal(registry.length,253);
 assert.equal(new Set(registry.map(x=>x.restaurantId)).size,23);
 assert.equal(new Set(registry.map(x=>x.key)).size,11);
 assert.equal(shared.entries.length,251);
 assert.equal(Object.values(ordinary.restaurants).flatMap(r=>Object.values(r.items||{})).filter(i=>i.src.startsWith('/assets/menu-item-images/beverages/')).length,0);
 const products=new Set();
 for(const r of registry){
  const mapping=merged.restaurants[r.restaurantId].items[r.id];
  assert.equal(mapping.item_name,r.name);
  assert.equal(mapping.src,r.image);
  assert.ok(existsSync('.'+r.image));
  if(r.action==='preserve_existing')assert.ok(!r.image.includes('/beverages/'));
  else {assert.equal(r.image,'/assets/menu-item-images/beverages/'+r.key+'.webp');products.add(r.image);}
 }
 assert.equal(products.size,11);
});
test('if separate beverage manifest is absent or invalid, existing ordinary photo data survives untouched',()=>{
 assert.deepEqual(mergeBeverageImageManifest(ordinary,null),ordinary);
 assert.deepEqual(mergeBeverageImageManifest(ordinary,{schema:'other',entries:shared.entries}),ordinary);
});
test('different owner mapping, invalid path and wrong source fingerprint do not override ordinary images',()=>{
 const row=shared.entries[0], changed=structuredClone(ordinary);
 changed.restaurants[row.restaurantId].items[row.itemId]={item_name:'Fresh owner photo',src:'/assets/menu-item-images/new.webp'};
 assert.deepEqual(mergeBeverageImageManifest(changed,shared).restaurants[row.restaurantId].items[row.itemId],changed.restaurants[row.restaurantId].items[row.itemId]);
 const invalid={...shared,legacyLabels:[],entries:[{...row,mapping:{...row.mapping,src:'https://outside.example/wrong.webp'}}]};
 assert.deepEqual(mergeBeverageImageManifest(ordinary,invalid),ordinary);
 const raw={id:row.itemId,name:row.mapping.item_name,photoBaseline:{path:row.mapping.expected_image_path,fingerprint:'incorrect'}};
 assert.equal(snapshotDishSearchSelection(raw,row.restaurantId,merged).src,'');
});


test('legacy generic label updates are scoped and preserve ordinary photo provenance',()=>{
 assert.equal(shared.legacyLabels.length,2);
 for(const row of shared.legacyLabels){
  const before=ordinary.restaurants[row.restaurantId].items[row.itemId];
  const after=merged.restaurants[row.restaurantId].items[row.itemId];
  assert.equal(before.item_name,row.expectedName);
  assert.deepEqual(after,{...before,item_name:row.nextName});
 }
});
