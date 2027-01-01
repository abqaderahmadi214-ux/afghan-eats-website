import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {existsSync, readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const require = createRequire(import.meta.url);
const {
  applyMenuItemImages, imageLabelMarkup, imagePath, imageFingerprint,
  classifyMenuIllustration, fillMissingMenuIllustrations, servingCardMarkup, dishSearchImage, suppressMenuReferenceImages,
} = require('../assets/menu-item-images.js');
const script = readFileSync('assets/menu-item-images.js', 'utf8');
const app = readFileSync('assets/app.js', 'utf8');
const poster = '/assets/menu-item-images/demo-poster.webp';
const photo = '/assets/menu-item-images/demo-photo.webp';

function mapping(extra = {}) {
  return {
    version: 1,
    restaurants: {
      'restaurant-exact': {
        name: 'Test Restaurant',
        items: {
          'item-exact': {
            item_name: 'Kabuli Pulao',
            kind: 'original',
            src: photo,
            source_url: 'https://example.com/dish',
            source_label: 'Restaurant Instagram',
            expected_image_url: poster,
            ...extra,
          },
        },
      },
    },
  };
}

function rendererContext({fetchImpl = async () => ({ok: true, json: async () => mapping()}), menu = {categories: [{id: 'cat'}], items: [{id: 'item-exact', name: 'Kabuli Pulao', description: 'The image is the original menu page, not an individual dish photo.', image_url: poster, price: 100, is_available: true}]} } = {}) {
  const listeners = [];
  const context = {
    console: {warn() {}},
    fetch: (url, ...args) => String(url).includes("public-beverage-image-manifest") ? Promise.resolve({ok: false}) : fetchImpl(url, ...args),
    AbortController,
    URL,
    setTimeout,
    clearTimeout,
    lang: 'en',
    esc: (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;'),
    money: (value) => `؋ ${value}`,
    t: (key) => key,
    resilientImageMarkup: (value) => value ? `<img src="${value}"><div class="premium-menu-placeholder media-fallback" hidden>Photo not added</div>` : '<div class="premium-menu-placeholder media-fallback">Photo not added</div>',
    publicMenuPrice: () => '؋ 100',
    document: {addEventListener: (...args) => listeners.push(args)},
    listeners,
    getMenu: async () => menu,
  };
  context.globalThis = context;
  const menuMoneyStart = app.indexOf('function menuMoney(');
  const menuMoneyEnd = app.indexOf('function publicMenuPrice(', menuMoneyStart);
  vm.runInNewContext(app.slice(menuMoneyStart, menuMoneyEnd), context);
  const partnerStart = app.indexOf('function orderingAvailable(');
  const partnerEnd = app.indexOf('function applyLang(', partnerStart);
  assert.ok(partnerStart >= 0 && partnerEnd > partnerStart);
  vm.runInNewContext(app.slice(partnerStart, partnerEnd), context);
  const helpersStart = app.indexOf('function itemPriceConfirmed(');
  const helpersEnd = app.indexOf('function publicMenuItemMarkup(', helpersStart);
  assert.ok(helpersStart >= 0 && helpersEnd > helpersStart);
  vm.runInNewContext(app.slice(helpersStart, helpersEnd), context);
  const start = app.indexOf('function publicMenuItemMarkup(');
  const end = app.indexOf('async function initRestaurantPage()', start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(app.slice(start, end).replace(/function directoryContactMarkup\([\s\S]*$/, ''), context);
  const menuStart = app.indexOf('function menuItemMarkup(');
  const menuEnd = app.indexOf('async function initRestaurantPage()', menuStart);
  vm.runInNewContext(app.slice(menuStart, menuEnd), context);
  const previewPublicMarkup = context.publicMenuItemMarkup;
  context.publicMenuItemMarkup = function publicMenuItemMarkupWithPreviewAvailability(item) {
    const markup = previewPublicMarkup(item);
    if (item?.is_available !== false) return markup;
    return markup
      .replace('class="menu-item public-menu-item premium-menu-card"', 'class="menu-item public-menu-item premium-menu-card menu-item-unavailable"')
      .replace('</div></article>', '<span class="ae-soldout">Temporarily unavailable</span></div></article>');
  };
  vm.runInNewContext(script, context);
  return context;
}

test('mapping requires exact restaurant ID, item ID, item name, and expected image baseline', () => {
  const original = {id: 'item-exact', name: 'Kabuli Pulao', image_url: poster, is_available: false};
  const menu = {categories: [{id: 'cat'}], items: [original]};
  assert.equal(applyMenuItemImages(menu, 'restaurant-wrong', mapping()), menu);
  assert.equal(applyMenuItemImages(menu, 'restaurant-exact', mapping({item_name: 'Kabuli Pulao (large)'})), menu);
  assert.equal(applyMenuItemImages(menu, 'restaurant-exact', mapping({expected_image_url: '/new-owner-photo.webp'})), menu);
  assert.equal(original.image_url, poster);
});

test('opaque URL fingerprint protects a same-path owner photo update without storing its query', () => {
  const oldUrl = 'https://cdn.example.com/menu/dish.jpg?v=baseline';
  const manifest = mapping();
  const entry = manifest.restaurants['restaurant-exact'].items['item-exact'];
  delete entry.expected_image_url;
  entry.expected_image_path = imagePath(oldUrl);
  entry.expected_image_fingerprint = imageFingerprint(oldUrl);
  const oldItem = {id: 'item-exact', name: 'Kabuli Pulao', image_url: oldUrl};
  const applied = applyMenuItemImages({items: [oldItem]}, 'restaurant-exact', manifest);
  assert.equal(applied.items[0].image_url, photo);
  const updatedItem = {...oldItem, image_url: 'https://cdn.example.com/menu/dish.jpg?v=owner-upload'};
  const updatedMenu = {items: [updatedItem]};
  assert.strictEqual(applyMenuItemImages(updatedMenu, 'restaurant-exact', manifest), updatedMenu);
  assert.equal(updatedItem.image_url, 'https://cdn.example.com/menu/dish.jpg?v=owner-upload');
  assert.match(entry.expected_image_fingerprint, /^[a-f0-9]{16}$/);
  assert.doesNotMatch(JSON.stringify(manifest), /\?v=baseline/);
});

test('image merge preserves all source rows, category data, availability, price, and text', () => {
  const original = {id: 'item-exact', name: 'Kabuli Pulao', description: 'Rice', image_url: poster, is_available: false, is_popular: true, price: 300, sort_order: 9};
  const other = {id: 'other', name: 'Mantu', image_url: '', is_available: true, price: 100};
  const menu = {categories: [{id: 'cat', name: 'Main'}], items: [original, other]};
  const result = applyMenuItemImages(menu, 'restaurant-exact', mapping());
  assert.notEqual(result, menu);
  assert.equal(result.items.length, menu.items.length);
  assert.deepEqual(result.categories, menu.categories);
  assert.strictEqual(result.items[1], other);
  assert.equal(result.items[0].image_url, photo);
  assert.equal(result.items[0]._menuImagePresentation.kind, 'original');
  for (const field of ['id', 'name', 'description', 'is_available', 'is_popular', 'price', 'sort_order']) {
    assert.equal(result.items[0][field], original[field], `${field} must not change`);
  }
  assert.equal(original.image_url, poster);
  assert.equal(original._menuImagePresentation, undefined);
});

test('missing live dish photo stays missing; no invented food or source mutation', () => {
  const item = {id: 'new-live-item', name: 'Ashak', image_url: '', description: 'A traditional dumpling', is_available: false, price: 250};
  const source = {categories: [{id: 'dumplings', name: 'Afghan'}], items: [item]};
  assert.strictEqual(fillMissingMenuIllustrations(source), source);
  assert.equal(item.image_url, '');
  assert.equal(item.price, 250);
});
test('manifest kind controls image labels while source metadata remains in the data', () => {
  const original = applyMenuItemImages({items: [{id: 'item-exact', name: 'Kabuli Pulao', image_url: poster}]}, 'restaurant-exact', mapping());
  assert.equal(original.items[0].image_url, photo);
  assert.equal(original.items[0]._menuImagePresentation.kind, 'original');
  assert.equal(original.items[0]._menuImagePresentation.source_url, 'https://example.com/dish');
  assert.equal(original.items[0]._menuImagePresentation.source_label, 'Restaurant Instagram');
  assert.equal(imageLabelMarkup(original.items[0]._menuImagePresentation), '');
  assert.doesNotMatch(imageLabelMarkup(original.items[0]._menuImagePresentation), /Photo source|https:\/\/example\.com\/dish/);
  const illustration = applyMenuItemImages({items: [{id: 'item-exact', name: 'Kabuli Pulao', image_url: poster}]}, 'restaurant-exact', mapping({kind: 'illustration'}));
  const presentation = illustration.items[0]._menuImagePresentation;
  const dari = imageLabelMarkup(presentation, 'fa');
  assert.equal(dari, '');
  assert.doesNotMatch(dari, /Illustration/);
  const label = imageLabelMarkup(presentation, 'en');
  assert.equal(label, '');
  assert.doesNotMatch(label, /تصویر نمونه|Illustration|data-menu-image-label/);
  assert.equal((label.match(/data-menu-image-label/g) || []).length, 0);
});

test('dish keywords and categories never guess a picture', () => {
  for (const name of ['Special Pizza', 'Chicken Wings', 'Qabili with Lamb', 'Unrecognized dish'])
    assert.equal(classifyMenuIllustration({name}), '');
});
test('failed mapped image leaves a useful card and hides its image labels', async () => {
  const ctx = rendererContext();
  const menu = await ctx.getMenu({id: 'restaurant-exact'});
  const item = menu.items[0];
  const markup = ctx.menuItemMarkup(item, {id: 'restaurant-exact'});
  assert.match(markup, /data-menu-image-src/);
  assert.match(markup, /premium-menu-placeholder media-fallback/);
  assert.doesNotMatch(markup, /data-menu-image-label/);
  let hidden = false;
  const event = {target: {
    hasAttribute: (name) => name === 'data-menu-image-src',
    closest: () => ({querySelectorAll: () => [{set hidden(value) { hidden = value; }}]}),
  }};
  ctx.listeners.find(([type]) => type === 'error')[1](event);
  assert.equal(hidden, true);
  assert.match(markup, /premium-menu-placeholder/);
});

test('replaced-image provenance is suppressed only in markup, never in live item data', async () => {
  const original = {id: 'item-exact', name: 'Kabuli Pulao', description: 'The image is the original menu page, not an individual dish photo. A fragrant rice dish.', image_url: poster, price: 100};
  const ctx = rendererContext({menu: {items: [original]}, fetchImpl: async () => ({ok: true, json: async () => mapping({kind: 'illustration'})})});
  const menu = await ctx.getMenu({id: 'restaurant-exact'});
  const markup = ctx.menuItemMarkup(menu.items[0], {id: 'restaurant-exact'});
  assert.doesNotMatch(markup, /original menu page, not an individual dish photo/i);
  assert.match(markup, /A fragrant rice dish/);
  assert.doesNotMatch(markup, />Illustration</);
  assert.doesNotMatch(markup, /data-menu-image-label/);
  assert.equal(original.description, 'The image is the original menu page, not an individual dish photo. A fragrant rice dish.');
});

test('unavailable browse menu items stay browse-only with a visible disabled browse button and no cart controls', async () => {
  const ctx = rendererContext();
  const browse = await ctx.getMenu({id: 'restaurant-exact', _browse_menu_preview: true});
  const unavailable = {...browse.items[0], is_available: false};
  ctx.AEPLATFORM = {status: {orderingEnabled: false}};
  const publicMarkup = ctx.publicMenuItemMarkup(unavailable);
  assert.match(publicMarkup, /browse-add-btn/);
  assert.match(publicMarkup, /aria-disabled="true"/);
  assert.match(publicMarkup, /data-ordering-paused="true"/);
  assert.doesNotMatch(publicMarkup, /onclick="openItem/);
  assert.match(publicMarkup, /menu-item-unavailable/);
  assert.doesNotMatch(publicMarkup, /cart|checkout/i);
  ctx.AEPLATFORM.status = {};
  const unknown = ctx.publicMenuItemMarkup(unavailable);
  assert.match(unknown, /aria-disabled="true"/);
  assert.match(unknown, /data-browse-add/);
  assert.match(unknown, /Ordering availability unconfirmed/);
  assert.doesNotMatch(unknown, /data-ordering-paused|onclick="openItem|cart|checkout/i);
  const regularMarkup = ctx.menuItemMarkup(unavailable, {id: 'restaurant-exact'});
  assert.match(regularMarkup, /<button[^>]*disabled/);
  assert.match(regularMarkup, /Temporarily unavailable/);
});


test('manifest failure hides known menu poster; no generic picture is substituted', async () => {
  const item = {id: 'item-exact', name: 'Kabuli Pulao', image_url: poster, is_available: false, price: 300, description: '1 kg. The image is the original menu page, not an individual dish photo.'};
  const source = {items: [item]};
  const ctx = rendererContext({menu: source, fetchImpl: async () => {throw new Error('offline');}});
  const result = await ctx.getMenu({id: 'restaurant-exact'});
  assert.equal(result.items[0].image_url, '');
  assert.equal(result.items[0].price, 300);
  assert.equal(result.items[0].is_available, false);
  assert.equal(item.image_url, poster);
  assert.doesNotMatch(ctx.menuItemMarkup(result.items[0], {id:'restaurant-exact'}), /<img /);
});
test('a transient manifest failure can recover on the next menu load without caching a blank result', async () => {
  let calls=0;
  const ctx=rendererContext({fetchImpl:async()=>{
    calls++;
    if(calls===1) throw new Error('temporary network loss');
    return {ok:true,json:async()=>mapping()};
  }});
  const restaurant={id:'restaurant-exact'};
  const failed=await ctx.getMenu(restaurant);
  assert.equal(failed.items[0].image_url,'');
  assert.equal(failed.items[0].price,100);
  assert.equal(calls,1);
  const [recovered,concurrent]=await Promise.all([ctx.getMenu(restaurant),ctx.getMenu(restaurant)]);
  assert.equal(recovered.items[0].image_url,photo);
  assert.equal(concurrent.items[0].image_url,photo);
  assert.equal(recovered.items[0].price,100);
  assert.equal(calls,2,'concurrent requests share one retry');
  assert.equal((await ctx.getMenu(restaurant)).items[0].image_url,photo);
  assert.equal(calls,2,'successful manifest stays cached');
});
test('held exact baseline hides a wrong or repeated image without mutating row; fresh owner upload wins', () => {
  const item = {id:'wrong', name:'Fillet', image_url:'/uploads/old-burger.webp',price:321,description:'Chicken fillet',is_available:false};
  const where = 'r1';
  const m = {version:1,restaurants:{[where]:{items:{},held_items:{wrong:{item_name:item.name,expected_image_path:item.image_url,expected_image_fingerprint:imageFingerprint(item.image_url)}}}}};
  const out = applyMenuItemImages({items:[item]},where,m).items[0];
  assert.equal(out.image_url,'');
  assert.equal(out._menuImagePresentation.pendingReview,true);
  for(const k of ['id','name','price','description','is_available']) assert.equal(item[k],out[k]);
  assert.equal(item.image_url,'/uploads/old-burger.webp');
  assert.equal(dishSearchImage(item,[where],m),'');
  const fresh={...item,image_url:'/uploads/new-owner-fillet.webp'};
  assert.strictEqual(applyMenuItemImages({items:[fresh]},where,m).items[0],fresh);
  assert.equal(dishSearchImage(fresh,[where],m),fresh.image_url);
  const renamed={...item,name:'Different recipe'};
  assert.strictEqual(applyMenuItemImages({items:[renamed]},where,m).items[0],renamed);
  assert.equal(suppressMenuReferenceImages({items:[renamed]},where,m).items[0].image_url,'');
  assert.equal(dishSearchImage(renamed,[where],m),'');
});
test('cached generic and delivery app pictures cannot appear in menu or search', () => {
  const bad=['/assets/menu-item-images/templated/generic/mixed-kebab.webp','https://mizbanapp.com/food.webp','https://loqma.delivery/food.webp'];
  for(const url of bad){
    const item={id:'i',name:'Fillet',image_url:url,price:123};
    assert.equal(fillMissingMenuIllustrations({items:[item]}).items[0].image_url,'');
    assert.equal(dishSearchImage(item,['r'],null),'');
    assert.equal(item.image_url,url);
  }
  const orig={id:'item-exact',name:'Kabuli Pulao',image_url:''};
  assert.strictEqual(applyMenuItemImages({items:[orig]},'restaurant-exact',mapping({expected_image_url:'',src:bad[0]})).items[0],orig);
});
test('duplicate raw source not repeated when manifest is unavailable',()=>{
  const a={id:'a',name:'A',image_url:'/uploads/meal.webp'},b={id:'b',name:'B',image_url:'/uploads/meal.webp'};
  const out=fillMissingMenuIllustrations({items:[a,b]});
  assert.strictEqual(out.items[0],a);
  assert.equal(out.items[1].image_url,'');
  assert.equal(b.image_url,a.image_url);
});
test('review fixture covers every known public dish without duplicate image content or generic references', () => {
  const m=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const audit=JSON.parse(readFileSync('tests/fixtures/reviewed-menu-image-audit.json','utf8'));
  assert.equal(m.photo_review_version,1);
  assert.equal(audit.restaurants.length,23);
  assert.equal(audit.restaurants.reduce((n,r)=>n+r.items.length,0),1204);
  const pathSet=new Set(),byteSet=new Set(),pixelSet=new Set();
  let checked=0, held=0;
  for(const r of audit.restaurants){
    const scope=m.restaurants[r.id];
    assert.ok(scope,r.name);
    const ids=new Set();
    for(const row of r.items){
      assert.ok(!ids.has(row.id));ids.add(row.id);
      const item=scope.items[row.id],hold=scope.held_items[row.id];
      assert.ok(Boolean(item)!==Boolean(hold),r.name+' / '+row.name);
      const entry=item||hold;
      assert.equal(entry.item_name,row.name);
      assert.equal(entry.expected_image_path,row.expected_image_path);
      assert.equal(entry.expected_image_fingerprint||'',row.expected_image_fingerprint);
      assert.doesNotMatch(JSON.stringify(entry),/[?&]token=|[?&]signature=/i);
      const sample={id:row.id,name:row.name,price:317,is_available:false,description:'Preserved menu description',image_url:entry.expected_image_path?'https://example.test'+entry.expected_image_path:''};
      // Signed URLs are deliberately excluded from this fixture. Use the same
      // path with a synthetic fingerprint for the universal rendering test.
      const copy={...entry};
      if(sample.image_url)copy.expected_image_fingerprint=imageFingerprint(sample.image_url);
      const testManifest={version:1,restaurants:{[r.id]:{items:item?{[row.id]:copy}:{},held_items:hold?{[row.id]:copy}:{}}}};
      const result=applyMenuItemImages({items:[sample]},r.id,testManifest).items[0];
      for(const k of ['id','name','price','is_available','description'])assert.equal(result[k],sample[k]);
      assert.equal(result.image_url,item?item.src:'');
      const owner={...sample,image_url:'https://example.test/new-owner-photo.webp'};
      assert.strictEqual(applyMenuItemImages({items:[owner]},r.id,testManifest).items[0],owner);
      if(hold){held++;assert.equal(row.src,'');continue;}
      checked++;
      assert.equal(item.reviewed,true);
      assert.ok(['original','illustration'].includes(item.kind));
      assert.ok(item.src.startsWith('/assets/menu-item-images/'));
      assert.doesNotMatch(item.src,/\/templated\/generic\/|\/generic\//);
      assert.equal(row.src,item.src);
      assert.ok(!pathSet.has(item.src),item.src);pathSet.add(item.src);
      assert.match(item.unique_pixel_sha256,/^[a-f0-9]{64}$/);
      assert.ok(!pixelSet.has(item.unique_pixel_sha256),item.src);pixelSet.add(item.unique_pixel_sha256);
      assert.ok(existsSync('.'+item.src),item.src);
      const bytes=readFileSync('.'+item.src);
      assert.ok(bytes.length>1024,item.src);
      const hash=createHash('sha256').update(bytes).digest('hex');
      assert.ok(!byteSet.has(hash),item.src);byteSet.add(hash);
    }
  }
  assert.equal(checked+held,1204);
  assert.ok(checked>=669);
});
test('six screenshot examples have specific new assets, not reused dishes', () => {
  const m=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const names=[
  ['d273c5f8-d994-4f29-8f1b-fd36851d42d1','Lamb Skewer Kebab','mawlana-lamb-skewer.webp'],
  ['d273c5f8-d994-4f29-8f1b-fd36851d42d1','Back Kebab','mawlana-back-kebab.webp'],
  ['d273c5f8-d994-4f29-8f1b-fd36851d42d1','Skewer Kebab','mawlana-skewer-kebab.webp'],
  ['8213b74f-3680-44c8-871a-783302bffbf5','Chelo Poshti Kebab','parmis-chelo-poshti.webp'],
  ['8213b74f-3680-44c8-871a-783302bffbf5','Poshti Kebab','parmis-poshti.webp'],
  ['8213b74f-3680-44c8-871a-783302bffbf5','Sabzi Pulao with Mahicha','parmis-sabzi-mahicha.webp']];
  for(const [rid,name,file] of names){
    const row=Object.values(m.restaurants[rid].items).find(x=>x.item_name===name);
    assert.ok(row,name);assert.ok(row.src.endsWith('/reviewed/'+file),name);assert.equal(row.kind,'illustration');assert.equal(row.photo_frame,'shah');
  }
});


test('dish search uses the exact verified photo path, never a guessed responsive filename',()=>{
  const search=readFileSync('assets/dish-search.js','utf8');
  assert.doesNotMatch(search, /dish\.image\.replace\(/);
  assert.match(search,/src="\$\{esc\(dish\.image\)\}/);
});

test('representative photo notice is clear, bilingual and appears only once outside cards',()=>{
  const ctx=rendererContext();const insertions=[];
  const content={querySelector:()=>insertions.length?{}:null,insertAdjacentHTML:(pos,val)=>insertions.push([pos,val])};
  const items=[{_menuImagePresentation:{kind:'illustration',src:photo,pendingReview:false}}];
  ctx.addRepresentativePhotoNote(content,items,'en');
  ctx.addRepresentativePhotoNote(content,items,'en');
  assert.equal(insertions.length,1);
  assert.match(insertions[0][1],/actual servings may differ/);
  const localized=[];
  ctx.addRepresentativePhotoNote({querySelector:()=>null,insertAdjacentHTML:(pos,val)=>localized.push(val)},items,'fa');
  assert.match(localized[0],/شکل واقعی سرو/);
  assert.doesNotMatch(localized[0],/<img/);
  ctx.addRepresentativePhotoNote({querySelector:()=>null,insertAdjacentHTML:()=>assert.fail('owner-only menu note')},[{_menuImagePresentation:{kind:'original'}}],'en');
});

test('restaurant menu cards use the exact reviewed image, not fabricated responsive variants',()=>{
  const app=readFileSync('assets/app.js','utf8');
  const source=app.match(/function renditionSrcset\(src\)\{[^\n]+\}/)[0];
  const ctx={URL,location:{origin:'https://afghaneats.net'}};
  vm.createContext(ctx);
  vm.runInContext(source,ctx);
  assert.equal(ctx.renditionSrcset('https://afghaneats.net/assets/menu-item-images/reviewed/parmis-poshti.webp'),'');
  assert.equal(ctx.renditionSrcset('/assets/menu-item-images/shah/any.webp'),'');
  assert.match(ctx.renditionSrcset('/assets/restaurant-card-illustrations/navid-restaurant.webp'),/-768\.webp/);
});

test('approved brand metadata keeps reviewed photo integrity and resolves all 23 restaurants without fake logos', () => {
  const m=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const audit=JSON.parse(readFileSync('tests/fixtures/reviewed-menu-image-audit.json','utf8'));
  const {brandForRestaurant,brandFrameParts,dishSearchFrame}=require('../assets/menu-item-images.js');
  let photos=0,held=0;
  for(const r of audit.restaurants){
    const brand=brandForRestaurant(m,[r.id]);assert.ok(brand,r.id);
    assert.equal(brand.name,r.name);
    if(brand.logo){assert.ok(existsSync('.'+brand.logo));assert.equal(brand.status,'profile-match');}
    else assert.equal(brand.status,'unverified');
    for(const row of r.items){
      const mapping=m.restaurants[r.id].items[row.id];
      if(!mapping){held++;continue;}
      photos++;assert.ok(['cutout','masked','foreground'].includes(mapping.brand_media));
      const frame=brandFrameParts(brand,mapping.brand_media,mapping.brand_mask);
      if(['masked','foreground'].includes(mapping.brand_media))assert.ok(existsSync('.'+mapping.brand_mask));
      if(mapping.brand_media==='legacy'){assert.equal(frame,null);continue;}
      assert.match(frame.overlays,/Afghan Eats<\/span>$/);assert.doesNotMatch(frame.overlays,/afghaneats\.net|ae-dish-restaurant-logo|ae-dish-restaurant-name/);
      assert.match(frame.attributes,/data-brand-photo=/);
      assert.ok(existsSync('./assets/menu-ribbons/satin-'+brand.colors[2].slice(1).toLowerCase()+'.webp'));
      assert.ok(frame.attributes.includes('/assets/menu-ribbons/satin-'+brand.colors[2].slice(1).toLowerCase()+'.webp'));
      const raw={id:row.id,name:row.name,image_url:mapping.expected_image_path?'https://example.test'+mapping.expected_image_path:''};
      const testMapping={...mapping};if(raw.image_url)testMapping.expected_image_fingerprint=imageFingerprint(raw.image_url);
      const testManifest={...m,restaurants:{[r.id]:{items:{[row.id]:testMapping}}}};
      assert.deepEqual(dishSearchFrame(raw,[r.id],testManifest),frame);
    }
  }
  assert.equal(photos,1000);assert.equal(held,204);
  const parmis=brandForRestaurant(m,['parmis-restaurant']);assert.equal(parmis.colors[2],'#c3a565');assert.match(parmis.logo,/parmis\.png$/);
  assert.equal(brandForRestaurant({brands:{test:{colors:['red','blue','green'],logo:'https://example.org/logo'}}},['test']),null);
});
