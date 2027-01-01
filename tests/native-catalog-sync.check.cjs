const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCatalog,loadInputs}=require('../scripts/build-native-catalog.cjs');
const REV='a2ee99c7d45c15d5bc034c6e006bcf712b8c0239';
const get=()=>loadInputs(REV,new Date().toISOString());
test('exact current website release, reviewed dishes and shared drinks',()=>{
  const {catalog,jobs}=createCatalog(get());
  assert.equal(catalog.menus.length,23);
  assert.equal(catalog.menus.reduce((n,m)=>n+m.items.length,0),1453);
  assert.equal(jobs.length,1250);
  assert.equal(new Set(jobs.map(x=>x.frameId)).size,1250);
  assert(catalog.menus.every(m=>m.profile.has_delivery===false&&m.profile.has_takeaway===false&&m.profile.is_open===false));
  assert.equal(Object.keys(catalog.foodCategoryIds).length,20);
});
test('a valid new website menu row and changed price are included in the next revision, without fictitious photo',()=>{
  const input=get(),scope=input.directory.find(x=>x.restaurant.id==='50-50-restaurant');
  const prior=scope.items[0];prior.price=95;
  const newDish={id:'reviewed-new-soup-test',name:'New Soup',name_dari:'شوربا',price:35,category_id:prior.category_id,sort_order:999};
  scope.items.push(newDish);input.directoryDelta.menus.find(x=>x.restaurantId===scope.restaurant.id).expectedCount++;
  input.revision='b'.repeat(40);
  const {catalog}=createCatalog(input),menu=catalog.menus.find(m=>m.id===scope.restaurant.id);
  assert.equal(catalog.websiteCommit,'b'.repeat(40));assert.equal(menu.items.find(x=>x.id===prior.id).price,95);
  assert.equal(menu.items.find(x=>x.id===newDish.id).photo,null);
});
test('a changed approved photo creates new content-keyed frame for the same dish',()=>{
  const input=get(),before=createCatalog(input);
  const [rid,scope]=Object.entries(input.baseManifest.restaurants).find(([_,x])=>Object.keys(x.items).length);
  const [itemId,mapping]=Object.entries(scope.items)[0];
  const old=mapping.src,replacement='/assets/menu-item-images/reviewed/catalog-test-new-source.webp';
  const baseAssetRead=input.assetRead;input.assetRead=p=>p===replacement?baseAssetRead(old):baseAssetRead(p);
  mapping.src=replacement;
  const {catalog}=createCatalog(input);
  const oldItem=before.catalog.menus.find(m=>m.id===rid).items.find(x=>x.id===itemId);
  const next=catalog.menus.find(m=>m.id===rid).items.find(x=>x.id===itemId);
  assert.notEqual(next.photo.frame,oldItem.photo.frame);assert.equal(next.photo.source,replacement);
});
test('fail closed on changed dish identity, duplicate ordinary photos, stale overlay, and hidden listing',()=>{
  for(const kind of ['wrong-name','duplicate','third-party','stale-overlay','hidden']){
    const input=get();const entries=Object.values(input.baseManifest.restaurants).flatMap(x=>Object.values(x.items));const a=entries[0],b=entries[1];
    if(kind==='wrong-name')a.item_name='Wrong dish';
    if(kind==='duplicate'){b.src=a.src;b.unique_pixel_sha256=a.unique_pixel_sha256;}
    if(kind==='third-party')a.src='https://example.invalid/photo.webp';
    if(kind==='stale-overlay')input.directoryDelta.menus[0].expectedCount--;
    if(kind==='hidden')input.directory.find(x=>x.restaurant.id==='50-50-restaurant').restaurant.status='archived';
    assert.throws(()=>createCatalog(input),kind);
  }
});
