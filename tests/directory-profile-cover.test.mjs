import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=x=>readFileSync(new URL(x,import.meta.url),'utf8');
const app=read('../assets/app.js'), listing=read('../assets/restaurant-listing-review.js');
const part=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function harness(lang='en'){
 const context={lang,URL,location:{origin:'https://afghaneats.net'},HTMLImageElement:class {},
    document:{addEventListener(){},body:{classList:{contains:()=>true}}}, esc:x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'),
    restaurantCard:r=>'<article><div class="restaurant-image">'+context.browseRestaurantMedia(r)+'</div><div class="restaurant-body"><h3>'+r.name+'</h3></div></article>',
    copy:(en,fa)=>lang==='fa'?fa:en};
 context.window=context; vm.createContext(context);
 vm.runInContext([
 part(app,'function safeMediaUrl(','function trustedRating('),
 part(app,'function restaurantProfileCover(','function restaurantCard('),
 ].join('\n'),context);
 const start=listing.indexOf('  function patchListingCardRendering() {');
 const end=listing.indexOf('  function ',start+4);
 vm.runInContext(listing.slice(start,end)+'\npatchListingCardRendering();',context);
 return context;
}
const logo='https://photos.example/profile.webp',cover='https://photos.example/owner.webp',gallery='https://photos.example/gallery.webp';
const shabha={id:'dee417e2-7c95-4b4a-8683-0034cec2dccc',name:'Shabha-ye Tehran Restaurant',logo_url:logo};
for(const lang of ['en','fa'])test('a card with only a logo shows that logo, with branded art kept as the error fallback: '+lang,()=>{
 const e=harness(lang);
 const p=e.browseRestaurantMedia({id:'another-id',name:'Restaurant',logo_url:logo});
 assert.match(p,/^<img[^>]*\ssrc="https:\/\/photos\.example\/profile\.webp"/);
 assert.match(p,/--card media-fallback" hidden/);
 assert.match(p,/Afghan Eats/);
 assert.doesNotMatch(p,/coming soon|به‌زودی|Photo unavailable/i);
});
test('every restaurant logo is a candidate behind its cover and gallery',()=>{
 const e=harness();
 assert.match(e.browseRestaurantMedia(shabha),/^<img[^>]*\ssrc="https:\/\/photos\.example\/profile\.webp"/);
 const p=e.browseRestaurantMedia({...shabha,cover_image_url:cover,gallery_images:[gallery]});
 assert.match(p,/^<img [^>]*\ssrc="[^"]*owner\.webp".*gallery\.webp.*profile\.webp/);
 assert.match(p,/--card media-fallback" hidden/);
 assert.match(e.browseRestaurantMedia({...shabha,id:'different-id'}),/^<img[^>]*\ssrc="https:\/\/photos\.example\/profile\.webp"/);
});
test('failed photos reveal the branded cover only after all available images fail',()=>{
 const e=harness(), fallback={hidden:true,classList:{contains:()=>true}};
 const img=vm.runInContext('new HTMLImageElement()',e);
 Object.assign(img,{hasAttribute:()=>true,dataset:{mediaFallbacks:JSON.stringify([gallery])},nextElementSibling:fallback});
 e.handleMediaError({target:img}); assert.equal(img.src,gallery);assert.equal(fallback.hidden,true);
 e.handleMediaError({target:img});assert.equal(img.hidden,true);assert.equal(fallback.hidden,false);
});
test('hosted logos replace exactly the broken objects, in all card and profile sources',()=>{
 const e=harness();
 e.safeQuoteMeta=()=>'';
 const url=(id,object)=>'https://firebasestorage.googleapis.com/v0/b/balmy-cirrus-410322.firebasestorage.app/o/'+encodeURIComponent('restaurants/'+id+'/restaurant_logo/'+object)+'?alt=media';
 for(const [id,object,file] of [['1327d332-053d-4702-a5d7-05abd85fa73c','74cd3e3f-8ae9-4aa9-bffd-ad8e655e0914.jpg','qoqnoos-restaurant.jpg'],['e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2','6dbf0b35-f919-4cd8-abed-43e0221e2fd0.jpg','food-box-restaurant.jpg'],['d273c5f8-d994-4f29-8f1b-fd36851d42d1','a77fec30-12f1-4eff-82e3-5c4283e73d87.webp','mawlana-restaurant.jpg'],['8213b74f-3680-44c8-871a-783302bffbf5','811077e4-815e-4b63-a570-ae02a0500300.jpg','parmis-restaurant.jpg'],['e388bc40-04b3-4da7-8d20-35559f65d923','56a488bc-532d-4eb3-826c-1ddce11d3682.jpg','mahtab-restaurant.jpg']]){
  const restaurant={id,name:'Restaurant',logo_url:url(id,object)};
  const p=e.browseRestaurantMedia(restaurant);
  assert.match(p,/^<img[^>]*\ssrc="https:\/\/afghaneats\.net\/assets\/restaurant-logos\//);
  assert.ok(p.includes('/assets/restaurant-logos/'+file),id+' -> '+file);
  assert.doesNotMatch(p,/firebasestorage/);
  assert.doesNotMatch(e.restaurantCard(restaurant),/firebasestorage/);
  assert.ok(e.restaurantCard(restaurant).includes('/assets/restaurant-logos/'+file));
  assert.ok(e.mediaCandidates(restaurant)[0].includes('/assets/restaurant-logos/'+file));
  assert.ok(readFileSync(new URL('../assets/restaurant-logos/'+file,import.meta.url)).length>0,file);
 }
 const reachable=e.browseRestaurantMedia({id:'1327d332-053d-4702-a5d7-05abd85fa73c',name:'Restaurant',logo_url:logo});
 assert.match(reachable,/^<img[^>]*\ssrc="https:\/\/photos\.example\/profile\.webp"/);
 const freshFirebase=url('1327d332-053d-4702-a5d7-05abd85fa73c','new-logo.jpg');
 assert.equal(e.renderHostedRestaurantLogo({id:'1327d332-053d-4702-a5d7-05abd85fa73c',logo_url:freshFirebase}),'');
 const other=e.browseRestaurantMedia({id:'f0c6fbb1-7e3c-4989-b745-feefa717cc2b',name:'Restaurant',logo_url:freshFirebase});
 assert.doesNotMatch(other,/restaurant-logos\//);
});
test('homepage dish circles use the available HD image and retain neutral fallbacks for other categories',()=>{
 const home=read('../index.html');
 for(const src of ['category-kebab-fallback.svg','category-qabuli-hd.webp','category-pizza-fallback.svg','category-karahi-fallback.svg','category-burger-fallback.svg','category-doner-fallback.svg','real-mantu-fallback.svg','real-ice-cream-fallback.svg']){
  assert.ok(home.includes('/assets/discovery/'+src),src);
  assert.ok(readFileSync(new URL('../assets/discovery/'+src,import.meta.url)).length>0,src);
 }
 const qabuli=readFileSync(new URL('../assets/discovery/category-qabuli-hd.webp',import.meta.url));
 assert.equal(qabuli.toString('ascii',0,4),'RIFF');
 assert.equal(qabuli.toString('ascii',8,16),'WEBPVP8 ');
 assert.ok((qabuli.readUInt16LE(26)&0x3fff)>=1280);
 assert.ok((qabuli.readUInt16LE(28)&0x3fff)>=1280);
 assert.match(home,/<a href="\/restaurants\?q=Qabuli" data-query-fa="قابلی"><img src="\/assets\/discovery\/category-qabuli-hd\.webp"/);
 for(const old of ['grilled-meat-kebab.webp','qabuli-rice.webp','mantu-dumplings.webp','generic-pizza.webp','turkish-doner.webp','ice-cream.webp','real-kebab.webp','real-qabuli.webp','real-pizza.webp','real-karahi.webp','real-burger.webp','real-doner.webp']) assert.ok(!home.includes('/assets/discovery/'+old),old);
});
test('directory loads current cover styles without changing dish search',()=>{
 assert.match(read('../assets/restaurant-profile-cover.css'), /\.restaurant-image:has\(> \.ae-restaurant-profile-cover--card:not\(\[hidden\]\)\) \{\s*aspect-ratio: 2 \/ 1 !important;/);
 assert.match(read('../restaurants.html'),/restaurant-profile-cover\.css\?v=20261225-hd-photo-quality/);
 assert.match(read('../restaurants.html'),/restaurant-listing-review\.js\?v=20261225-logo-object-match/);
 assert.match(listing,/resilientRestaurantImageMarkup/);
 assert.match(read('../restaurants.html'),/data-search-menu-images src="\/assets\/menu-item-images\.js\?v=20261225-mawlana-sar-dast"/);
});

test('updated cover images are out of flow before and after loading',()=>{
 const css=read('../assets/restaurant-profile-cover.css');
 for(const id of ["qoqnoos-restaurant","food-box-restaurant","mawlana-restaurant","parmis-restaurant","mahtab-restaurant","dee417e2-7c95-4b4a-8683-0034cec2dccc","f0c6fbb1-7e3c-4989-b745-feefa717cc2b"]) assert.ok(css.includes('[href$="id='+id+'"]'));
 assert.match(css,/\) > \.restaurant-image > img \{\s*position: absolute;\s*inset: 0;/);
 assert.match(css,/\) > \.restaurant-image > img\[hidden\] \{ display: none !important; \}/);
});
