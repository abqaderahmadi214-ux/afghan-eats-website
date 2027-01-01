/** Build a data-only Customer catalogue from one deployed website revision.
 * No private API, credentials, executable remote payload, or order activation. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const rules = require('../assets/menu-item-images.js');
const root = path.resolve(__dirname, '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root,'data',name+'.json'),'utf8'));
const id = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(value);
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const rowsById = rows => {
  assert(Array.isArray(rows) && rows.length <= 5000);
  const map = new Map();
  for (const row of rows) {
    assert(row && id(row.id) && !map.has(row.id), 'Invalid or duplicate row ID');
    map.set(row.id, row);
  }
  return map;
};
const string = (s,max=500) => typeof s === 'string' && s.length <= max ? s : undefined;
const nullableText = (s,max=500) => string(s,max) ?? null;
function priceSizes(value){
  if(value==null)return null;
  const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  if(Array.isArray(value)){assert(value.length<=30&&value.every(valid),'Invalid portion prices');return value;}
  assert(typeof value==='object'&&Object.keys(value).length<=30&&Object.entries(value).every(([k,n])=>k.length<=80&&valid(n)),'Invalid portion prices');
  return value;
}
const safePhoto = s => typeof s === 'string' && /^\/assets\/menu-item-images\/[A-Za-z0-9_./-]+\.webp$/.test(s) && !s.split('/').includes('..') && !rules.isGenericDishImage(s);
const ownLogo = s => typeof s === 'string' && /^\/assets\/restaurant-logos\/menu-brands\/[a-z0-9-]+\.png$/.test(s);
const ownCover = s => typeof s === 'string' && /^\/assets\/restaurant-covers\/[A-Za-z0-9_.-]+\.(?:webp|png|jpg|jpeg)$/.test(s);
const firstPartyProfile = (value, kind) => {
  if (typeof value !== 'string') return null;
  try {
    const url=new URL(value,'https://afghaneats.net');
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash) return null;
    if(['afghaneats.net','www.afghaneats.net','afghaneats-api.onrender.com'].includes(url.hostname)&&/^\/media\/restaurant\/[a-zA-Z0-9_-]+$/.test(url.pathname))return url.href;
    if(url.origin==='https://afghaneats.net'&&((kind==='cover'&&ownCover(url.pathname))||(kind==='logo'&&/^\/assets\/restaurant-logos\/(?:menu-brands\/)?[A-Za-z0-9_.-]+\.(?:webp|png|jpg|jpeg)$/.test(url.pathname))))return url.href;
  } catch {}
  return null;
};
function equalExpected(previous,expected,fields) {
  return previous && expected && fields.every(k=>JSON.stringify(previous[k]??null)===JSON.stringify(expected[k]??null));
}
function mergeDirectory(base,delta,registry) {
  assert(delta.schema==='afghan-eats-public-beverage-directory-v1'&&Array.isArray(delta.menus));
  const result=structuredClone(base);
  const byId=new Map(result.map(r=>[r.restaurant.id,r]));
  assert(byId.size===result.length);
  const seen=new Set(), operations=new Set();
  for(const scope of delta.menus){
    const rid=scope.restaurantId, menu=byId.get(rid);
    assert(id(rid)&&menu&&!seen.has(rid)&&scope.expectedCount===menu.items.length,'Stale directory delta');
    seen.add(rid);
    const rows=rowsById(menu.items), categories=rowsById(menu.categories);
    if(scope.newCategory!==null){
      const c=scope.newCategory;assert(id(c.id)&&c.restaurant_id===rid&&c.name==='Drinks'&&!categories.has(c.id));
      categories.set(c.id,c);
    }
    for(const op of scope.items){
      const next=op.next, key=rid+'|'+next.id, old=rows.get(next.id), registered=registry.get(key);
      assert(id(next.id)&&!operations.has(key)&&categories.has(next.category_id)&&typeof next.name==='string'&&typeof next.name_dari==='string'&&Number.isFinite(next.price)&&next.price>=0);
      operations.add(key);
      if(registered)for(const k of ['id','name','name_dari','price','category_id'])assert.equal(next[k],registered[k]);
      else assert(key==='dehkadeh-fast-food|dk-soft-drink'&&next.name==='Small Soft Drink'&&next.price===10);
      if(op.expected===null){
        assert(!old&&registered?.action==='insert'&&next.restaurant_id===rid&&next.is_available===false&&!next.image_url&&!next.description&&!next.description_dari&&!next.price_sizes);
      }else{
        assert(equalExpected(old,op.expected,Object.keys(op.expected))&&Object.keys(next).every(k=>Object.hasOwn(op.expected,k)));
      }
      rows.set(next.id,{...old,...next});
    }
    menu.items=[...rows.values()];menu.categories=[...categories.values()];
  }
  for(const [key,row] of registry)if(row.route==='public-herat-directory.json')assert(operations.has(key),'Missing approved shared beverage');
  return result;
}
function mergeSearch(base,delta,registry){
  assert(base.schema==='afghan-eats-public-dish-search-v1'&&delta.schema==='afghan-eats-public-beverage-search-v1');
  assert(delta.baseVerifiedAt===base.verifiedAt&&Number.isFinite(Date.parse(delta.verifiedAt))&&Date.parse(delta.verifiedAt)>=Date.parse(base.verifiedAt),'Stale search delta');
  const result=structuredClone(base), seen=new Set(), operations=new Set();
  for(const scope of delta.menus){
    const rid=scope.restaurantId, old=result.restaurants[rid];
    assert(id(rid)&&old&&!seen.has(rid)&&old.route===scope.route&&old.listedCount===scope.expectedListedCount&&old.restaurantUpdatedAt===scope.expectedRestaurantUpdatedAt,'Stale search scope');
    seen.add(rid);
    const rows=rowsById(old.items);
    for(const op of scope.items){
      const next=op.next, key=rid+'|'+next.id, registered=registry.get(key), prior=rows.get(next.id);
      assert(id(next.id)&&!operations.has(key)&&typeof next.name==='string'&&typeof next.name_dari==='string'&&Number.isFinite(next.price)&&next.price>=0&&!next.photoBaseline?.path&&!next.photoBaseline?.fingerprint);
      operations.add(key);
      if(registered)for(const k of ['id','name','name_dari','price'])assert.equal(next[k],registered[k]);
      else assert(key==='d273c5f8-d994-4f29-8f1b-fd36851d42d1|b08c2267-be36-4c95-b0b4-9c78c5420f30'&&next.name==='Large Soft Drink'&&next.price===50);
      if(op.expected===null)assert(!prior&&registered?.action==='insert');else assert(equalExpected(prior,op.expected,Object.keys(op.expected)));
      rows.set(next.id,{...prior,...next});
    }
    assert.equal(rows.size,scope.itemCount);assert.equal(scope.listedCount-old.listedCount,rows.size-old.items.length);
    result.restaurants[rid]={...old,items:[...rows.values()],listedCount:scope.listedCount,restaurantUpdatedAt:scope.restaurantUpdatedAt};
  }
  for(const [key,row]of registry)if(row.route!=='public-herat-directory.json'&&row.action!=='preserve_existing')assert(operations.has(key),'Missing approved API beverage');
  result.verifiedAt=delta.verifiedAt;return result;
}
function createCatalog({directory,index,baseManifest,beverageManifest,beverageRegistry,directoryDelta,searchDelta,foodIndex,revision,builtAt,assetRead}){
  assert(/^[a-f0-9]{40}$/.test(revision)&&Number.isFinite(Date.parse(builtAt)),'Deployment revision required');
  assert(baseManifest.version===1&&baseManifest.photo_review_version===1);
  const registered=new Map();
  for(const row of beverageRegistry){
    const key=row.restaurantId+'|'+row.id;
    assert(id(row.restaurantId)&&id(row.id)&&id(row.key)&&!registered.has(key)&&safePhoto(row.image)&&Number.isFinite(row.price)&&row.price>=0&&['insert','preserve_existing','update_existing','approved_variant_reconciliation'].includes(row.action));
    registered.set(key,row);
  }
  const effectiveDirectory=mergeDirectory(directory,directoryDelta,registered);
  const source=mergeSearch(index,searchDelta,registered);
  const merged=rules.mergeBeverageImageManifest(baseManifest,beverageManifest);
  assert(merged!==baseManifest,'Invalid beverage photo manifest');
  const publishedIds=Object.keys(merged.brands);
  assert(publishedIds.length>0&&publishedIds.length<=1000);
  const restaurantIds=new Set(publishedIds),menus=[],jobs=[],seenSource=new Set(),seenPixels=new Set(),seenBytes=new Set(),hashes=new Map();
  const fileHash=(file)=>{if(!hashes.has(file)){const bytes=assetRead(file);assert(bytes.length>100,'Missing asset: '+file);hashes.set(file,hash(bytes));}return hashes.get(file)};
  const directoryById=new Map(effectiveDirectory.map(v=>[v.restaurant.id,v]));
  for(const rid of publishedIds){
    assert(id(rid),'Invalid restaurant ID');
    const brand=merged.brands[rid],scope=merged.restaurants[rid];
    assert(scope&&typeof brand.name==='string'&&brand.name.trim()&&brand.name.length<200&&Array.isArray(brand.colors)&&brand.colors.length===3&&brand.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c)));
    if(brand.logo){assert(ownLogo(brand.logo)&&brand.status==='profile-match','Unverified profile logo');fileHash(brand.logo);}
    const api=source.restaurants[rid];
    const staticMenu=directoryById.get(rid);
    const route=api?.route??'directory';
    assert(['restaurants.getMenu','restaurants.getBrowseMenu','directory'].includes(route));
    assert(api||staticMenu?.items?.length,'Reviewed restaurant lacks public menu');
    if(!api){const r=staticMenu.restaurant;assert(!['archived','hidden','deleted','rejected','declined','suspended','disabled','inactive'].some(x=>[r.status,r.application_status,r.partner_application_status].some(v=>String(v||'').trim().toLowerCase()===x))&&!r.archived_at&&!r.is_archived&&!r.hidden&&!r.is_hidden,'Hidden directory restaurant');}
    if(api) assert(Number.isInteger(api.listedCount)&&api.listedCount>=api.items.length&&typeof api.name==='string');
    const rows=rowsById(api?.items??staticMenu.items), categories=api?[]:[...rowsById(staticMenu.categories).values()].map(c=>({id:c.id,name:string(c.name,200),name_dari:nullableText(c.name_dari,200),sort_order:Number(c.sort_order)||0}));
    if(!api)assert(categories.every(c=>c.name));
    const categoryIds=new Set(categories.map(c=>c.id)),items=[];
    for(const [iid,row] of rows){
      assert(typeof row.name==='string'&&row.name.trim()&&row.name.length<=250&&(row.price===null||Number.isFinite(row.price)&&row.price>=0),'Invalid public item');
      if(!api)assert(categoryIds.has(row.category_id),'Unknown public category');
      const map=scope.items[iid]; let photo=null;
      if(map){
        assert(map.reviewed===true&&map.item_name===row.name&&!scope.held_items?.[iid]&&['original','illustration'].includes(map.kind)&&safePhoto(map.src)&&['cutout','masked','foreground'].includes(map.brand_media),'Unreviewed or mismatched photo');
        const shared=map.src.startsWith('/assets/menu-item-images/beverages/');
        if(shared){
          const record=registered.get(rid+'|'+iid);assert(record&&record.image===map.src&&record.name===row.name&&record.price===row.price&&map.kind==='illustration','Shared beverage identity mismatch');
        }else{
          assert(!seenSource.has(map.src)&&/^[a-f0-9]{64}$/.test(map.unique_pixel_sha256)&&!seenPixels.has(map.unique_pixel_sha256),'Duplicate ordinary photo');
          seenSource.add(map.src);seenPixels.add(map.unique_pixel_sha256);
          const digest=fileHash(map.src);assert(!seenBytes.has(digest),'Duplicate ordinary photo bytes');seenBytes.add(digest);
        }
        const selected=api?rules.snapshotDishSearchSelection(row,rid,merged):rules.dishSearchSelection(row,[rid],merged);
        assert.equal(selected.src,map.src,'Source photo baseline mismatch: '+rid+'/'+iid);
        if(['masked','foreground'].includes(map.brand_media)){assert(/^\/assets\/menu-photo-masks\/[a-f0-9]{16}\.svg$/.test(map.brand_mask));fileHash(map.brand_mask);}
        const frameId=hash(JSON.stringify([rid,iid,map.src,fileHash(map.src),map.brand_mask?fileHash(map.brand_mask):null,brand.logo?fileHash(brand.logo):null,brand.colors,brand.name,brand.shape,'native-catalog-frame-white-satin-wave-v6']));
        jobs.push({frameId,restaurantId:rid,itemId:iid,src:map.src,media:map.brand_media,mask:map.brand_mask??null,brand:{name:brand.name,logo:brand.logo??'',colors:brand.colors,shape:brand.shape??''}});
        photo={kind:map.kind,frame:'/assets/customer-native-frames/'+frameId+'.webp',source:map.src,sourceLabel:nullableText(map.source_label,400),baseline:{path:map.expected_image_path??'',fingerprint:map.expected_image_fingerprint??'',updatedAt:map.expected_updated_at??null},shared};
      }
      items.push({id:iid,name:row.name,name_dari:nullableText(row.name_dari,250),description:nullableText(rules.stripLegacyImageProvenance(row.description),2000),description_dari:nullableText(rules.stripLegacyImageProvenance(row.description_dari),2000),price:row.price,price_sizes:priceSizes(row.price_sizes),is_vegetarian:row.is_vegetarian===true,is_spicy:row.is_spicy===true,is_popular:row.is_popular===true,category_id:api?null:row.category_id,sort_order:Number(row.sort_order)||0,photo});
    }
    assert(Object.keys(scope.items).every(k=>rows.has(k)),'Reviewed image missing its public dish');
    const info=staticMenu?.restaurant;
    const profile={id:rid,name:api?.name??info.name,name_dari:nullableText(info?.name_dari,200),slug:id(info?.slug)?info.slug:rid,description:nullableText(info?.description,2000),description_dari:nullableText(info?.description_dari,2000),address:nullableText(info?.address,500),address_dari:nullableText(info?.address_dari,500),city:nullableText(info?.city,100),category_primary:nullableText(info?.category_primary,100),cuisine_tags:(info?.cuisine_tags??[]).filter(s=>typeof s==='string'&&s.length<=100).slice(0,20),logo_url:brand.logo?'https://afghaneats.net'+brand.logo:firstPartyProfile(info?.logo_url,'logo'),cover_image_url:firstPartyProfile(info?.cover_image_url,'cover'),listing_mode:'directory',has_delivery:false,has_takeaway:false,is_open:false};
    menus.push({id:rid,route,listedCount:api?.listedCount??items.length,restaurantUpdatedAt:api?.restaurantUpdatedAt??null,profile,categories,items});
  }
  assert.equal(restaurantIds.size,menus.length);assert.equal(jobs.length,new Set(jobs.map(x=>x.frameId)).size);
  assert(foodIndex&&foodIndex.menusReviewed===restaurantIds.size&&foodIndex.ids&&typeof foodIndex.ids==="object","Unverified category index");
  const foodCategoryIds={};
  for(const [key,ids] of Object.entries(foodIndex.ids)){
    const normalized=key.replace(/([a-z])([A-Z])/g,"$1-$2").toLowerCase();
    assert(/^[a-z][a-z-]{0,40}$/.test(normalized)&&Array.isArray(ids)&&ids.every(id=>restaurantIds.has(id))&&new Set(ids).size===ids.length,"Invalid category scope");
    foodCategoryIds[normalized]=ids;
  }
  return {catalog:{schema:'afghan-eats-customer-catalog-v1',websiteCommit:revision,builtAt,searchVerifiedAt:source.verifiedAt,foodCategoryIds,menus},jobs};
}
function loadInputs(revision,builtAt) {
  const safeAsset=p=>{assert(p.startsWith('/assets/')&&!p.split('/').includes('..'));const file=fs.realpathSync(path.join(root,p.slice(1)));assert(file.startsWith(root+path.sep+'assets'+path.sep));return fs.readFileSync(file);};
  const match=fs.readFileSync(path.join(root,'assets/app.js'),'utf8').match(/const AE_PUBLIC_FOOD_INDEX = (\{[^\n]*\});/);
  assert(match,'Public food category index unavailable');
  return {foodIndex:JSON.parse(match[1]),directory:read('public-herat-directory'),index:read('public-dish-search-index'),baseManifest:read('menu-item-images'),beverageManifest:read('public-beverage-image-manifest'),beverageRegistry:read('public-beverage-registry'),directoryDelta:read('public-beverage-directory-delta'),searchDelta:read('public-beverage-search-delta'),revision,builtAt,assetRead:safeAsset};
}
if(require.main===module){
  const revision=process.env.RENDER_GIT_COMMIT||process.env.COMMIT_REF||process.argv[2]; 
  const out=path.resolve(process.argv[3]||root);
  const {catalog,jobs}=createCatalog(loadInputs(revision,new Date().toISOString()));
  const frames=path.join(out,'assets/customer-native-frames');fs.mkdirSync(frames,{recursive:true});
  // Send validated jobs on stdin; the Python renderer never accesses a URL.
  execFileSync(process.env.CUSTOMER_CATALOG_PYTHON||'python3',[path.join(__dirname,'render-native-catalog-frames.py'),root,frames],{input:JSON.stringify(jobs),stdio:['pipe','inherit','inherit'],maxBuffer:1024*1024*16});
  for(const job of jobs)assert(fs.statSync(path.join(frames,job.frameId+'.webp')).size>1000);
  fs.mkdirSync(path.join(out,'data'),{recursive:true});
  const target=path.join(out,'data/customer-native-catalog.json');fs.writeFileSync(target+'.tmp',JSON.stringify(catalog)+'\n');fs.renameSync(target+'.tmp',target);
  console.log('Customer catalogue:',catalog.menus.length,'menus',catalog.menus.reduce((n,m)=>n+m.items.length,0),'items',jobs.length,'frames');
}
module.exports={createCatalog,loadInputs};
