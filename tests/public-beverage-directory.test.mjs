import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const original=read('data/public-herat-directory.json'),delta=read('data/public-beverage-directory-delta.json'),registry=read('data/public-beverage-registry.json');
const code=fs.readFileSync('assets/app.js','utf8').split('function aeApplyPublicBeverageDirectoryDelta(')[1].split('\nasync function loadRestaurantSeeds')[0];
const merge=vm.runInNewContext('(function aeApplyPublicBeverageDirectoryDelta('+code+')');
const merged=merge(original,delta);
test('seven static directories receive 77 beverage slots, keeping original venue metadata and owner records',()=>{
 assert.notEqual(merged,original);assert.equal(merged.length,original.length);
 for(const old of original){const row=merged.find(x=>x.restaurant.id===old.restaurant.id);assert.deepEqual(row.restaurant,old.restaurant);const scope=delta.menus.find(x=>x.restaurantId===old.restaurant.id);if(!scope){assert.deepEqual(row,old);continue;}const scoped=registry.filter(x=>x.restaurantId===old.restaurant.id);assert.equal(scoped.length,11);for(const item of scoped){const actual=row.items.find(i=>i.id===item.id);assert(actual);assert.equal(actual.name,item.name);assert.equal(actual.name_dari,item.name_dari);assert.equal(actual.price,item.price);if(item.action==='insert')assert.equal(actual.is_available,false);}
 for(const prev of old.items){const op=scope.items.find(x=>x.next.id===prev.id);const actual=row.items.find(i=>i.id===prev.id);assert.deepEqual(JSON.parse(JSON.stringify(actual)),op?{...prev,...op.next}:prev);}}
});
test('delta fails closed if directory count, existing name, stock or scope differs',()=>{for(const alter of [x=>x.menus[0].expectedCount++,x=>x.menus[0].items[0].next.is_available=true,x=>x.menus[0].restaurantId='other',x=>x.menus.find(y=>y.items.some(i=>i.expected)).items.find(i=>i.expected).expected.name='Wrong']){const bad=structuredClone(delta);alter(bad);assert.equal(merge(original,bad),original);}});
