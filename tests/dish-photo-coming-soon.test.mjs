import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=x=>readFileSync(new URL(x,import.meta.url),'utf8');
const app=read('../assets/app.js'), script=read('../assets/menu-item-images.js');
const between=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const row={ id:'fixture-dish',name:'Fixture dish',name_dari:'غذای نمونه', price:120 };
const photo='https://restaurant.example/photo.webp';
const near='<div class="menu-dish-photo-soon media-fallback" data-photo-coming-soon';
const originalAlt='https://restaurant.example/alternate.webp';
function setup(lang,active=true,search=false){
 const ctx={lang,URL,AbortController,setTimeout,clearTimeout,queueMicrotask,HTMLImageElement:class {removeAttribute(n){delete this[n]}},
   location:{origin:'https://afghaneats.net'},document:{currentScript:{hasAttribute:k=>k==='data-dish-photo-coming-soon'?active:k==='data-search-menu-images'&&search},addEventListener(){}},
   esc:s=>String(s),publicMenuPrice:i=>'؋ '+i.price,restaurantConfirmsItem:()=>false,priceConfirmationMarkup:()=>'',dishConfirmedDetailsMarkup:()=>'',
   menuItemMarkup(i){return ctx.publicMenuItemMarkup(i);}};
 ctx.window=ctx;ctx.currentRestaurant={id:'darbar-herat',name:'Darbar'};
 vm.createContext(ctx);
 ctx.t=k=>k==='provisionalBadge'?'Menu preview — ordering not yet confirmed':k;
 vm.runInContext([between('function isConfirmedPartner(','function listingKind('),between('function safeMediaUrl(','function trustedRating('),
   between("const PRICE_PENDING_FIELD_VISIT_EN=",'function dishConfirmedDetailsMarkup('),
   between('function browseAddButton(','function menuItemMarkup('),script].join('\n'),ctx);
 return ctx;
}
for(const lang of ['en','fa'])test('blank and pending dishes show neutral image-unavailable copy in '+lang,()=>{
 const e=setup(lang);
 const pending={...row,image_url:'/assets/menu-item-images/serving-reference.webp',_menuImagePresentation:{kind:'illustration',pendingReview:true,src:'/assets/menu-item-images/serving-reference.webp'}};
 for(const i of [row,pending]){
  const mark=e.publicMenuItemMarkup(i);
  assert.ok(mark.includes(near+'>'));
  assert.match(mark,/Afghan Eats/);
  assert.match(mark,lang==='fa'?/عکس موجود نیست/:/Photo unavailable/);
  assert.doesNotMatch(mark,/Photo source|به‌زودی|coming soon/i);
  assert.match(mark,lang==='fa'?/غذای نمونه/:/Fixture dish/);
  assert.match(mark,/120/);
  assert.doesNotMatch(mark,/<img|serving-reference|data-menu-text-only|menu-serving-card|Illustration/);
 }
});
test('working owner photo renders unchanged with the new fallback hidden',()=>{
 const e=setup('en');const m=e.publicMenuItemMarkup({...row,image_url:photo});
 assert.match(m,/src="https:\/\/restaurant\.example\/photo\.webp"/);
 assert.ok(m.includes(near+' hidden>'));
 assert.match(m,/Fixture dish/);
});
test('reviewed image and source credit are retained',()=>{
 const e=setup('en'),metadata={kind:'original',src:photo,source_url:'https://restaurant.example/menu',source_label:'Restaurant menu'};
 const item={...row,image_url:photo,_menuImagePresentation:metadata},m=e.publicMenuItemMarkup(item);
 assert.match(m,/data-menu-image-src="true"/);
 assert.match(m,/data-menu-photo="true"/);
 assert.doesNotMatch(m,/data-media-min-width|data-media-min-height|visibility:hidden/);
 assert.doesNotMatch(m,/Photo source|href="https:\/\/restaurant\.example\/menu"/);assert.ok(m.includes(near+' hidden>'));
 assert.equal(item._menuImagePresentation.source_url,'https://restaurant.example/menu');
 assert.equal(item._menuImagePresentation.source_label,'Restaurant menu');
});
test('illustration images display without labels or a size gate',()=>{
 const e=setup('en'),asset='/assets/menu-item-images/hd/fixture-dish.webp';
 const item={...row,image_url:asset,_menuImagePresentation:{kind:'illustration',src:asset,source_url:'',source_label:'local provenance'}};
 const english=e.publicMenuItemMarkup(item);
 assert.match(english,/data-menu-photo="true"/);
 assert.doesNotMatch(english,/data-media-min-width|data-media-min-height|visibility:hidden/);
 assert.doesNotMatch(english,/>Illustration</);
assert.doesNotMatch(english,/data-menu-image-label/);
 assert.doesNotMatch(english,/AI-generated|Photo source|local provenance/);
 e.lang='fa';
 const dari=e.publicMenuItemMarkup(item);
 assert.doesNotMatch(dari,/>تصویر نمونه</);
assert.doesNotMatch(dari,/data-menu-image-label/);
 assert.doesNotMatch(dari,/هوش مصنوعی|منبع عکس/);
});
test('public menu previews keep browse-only wording without AI or photo-source disclosure',()=>{
 const preview=read('../assets/menu-preview.js');
 // The duplicate preview notice was removed: the single platform pause
 // notice (#aeOrderingPauseContext) is the one notice on preview pages.
 assert.doesNotMatch(preview,/menu-preview-browse-only/);
 assert.match(read('../assets/platform-status.js'),/#aeOrderingPauseContext|aeOrderingPauseContext/);
 assert.doesNotMatch(preview,/AI-generated|AI generated|هوش مصنوعی|منبع عکس|Photo source/i);
});
test('a real menu photo displays after loading at any size and its neutral fallback stays hidden',()=>{
 const e=setup('en'),fallback={hidden:true,classList:{contains:c=>c==='media-fallback'}};
 const image=vm.runInContext('new HTMLImageElement()',e);
 Object.assign(image,{dataset:{menuPhoto:'true'},nextElementSibling:fallback,naturalWidth:675,naturalHeight:1200,hidden:false,style:{removeProperty(){}}});
 e.handleMediaLoad({target:image});
 assert.equal(image.dataset.aeHdVerified,'true');
 assert.equal(image.hidden,false);
 assert.equal(fallback.hidden,true);
});
test('real alternate photos are tried before revealing new artwork on failure',()=>{
 const e=setup('en');const fallback={hidden:true,classList:{contains:c=>c==='media-fallback'}};
 const image=vm.runInContext('new HTMLImageElement()',e);
 Object.assign(image,{hasAttribute:()=>true,dataset:{mediaFallbacks:JSON.stringify([originalAlt])},nextElementSibling:fallback});
 e.handleMediaError({target:image});
 assert.equal(image.src,originalAlt);assert.equal(fallback.hidden,true);
 e.handleMediaError({target:image});
 assert.equal(image.hidden,true);assert.equal(fallback.hidden,false);
});
test('browser search stays unchanged; decoration is only enabled on menu details',()=>{
 const e=setup('en',false,true);
 assert.doesNotMatch(e.publicMenuItemMarkup(row),/data-photo-coming-soon/);
 assert.equal(e.AfghanEatsSearchDishImages.safe('https://mizbanapp.com/sample.webp'),'');
 assert.match(read('../restaurant.html'),/data-dish-photo-coming-soon src="\/assets\/menu-item-images\.js\?v=[^\"']+"/);
 assert.match(read('../assets/menu-item-images.css'),/menu-dish-photo-soon\[hidden\] \{ display: none !important/);
});
