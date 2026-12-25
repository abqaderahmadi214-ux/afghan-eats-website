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
test('directory loads current cover styles without changing dish search',()=>{
 assert.match(read('../assets/restaurant-profile-cover.css'), /\.restaurant-image:has\(> \.ae-restaurant-profile-cover--card:not\(\[hidden\]\)\) \{\s*aspect-ratio: 2 \/ 1 !important;/);
 assert.match(read('../restaurants.html'),/restaurant-profile-cover\.css\?v=20261225-hd-photo-quality/);
 assert.match(read('../restaurants.html'),/restaurant-listing-review\.js\?v=20261225-restore-photos/);
 assert.match(listing,/resilientRestaurantImageMarkup/);
 assert.match(read('../restaurants.html'),/data-search-menu-images src="\/assets\/menu-item-images\.js\?v=20261225-mawlana-sar-dast"/);
});

test('updated cover images are out of flow before and after loading',()=>{
 const css=read('../assets/restaurant-profile-cover.css');
 for(const id of ["qoqnoos-restaurant","food-box-restaurant","mawlana-restaurant","parmis-restaurant","mahtab-restaurant","dee417e2-7c95-4b4a-8683-0034cec2dccc","f0c6fbb1-7e3c-4989-b745-feefa717cc2b"]) assert.ok(css.includes('[href$="id='+id+'"]'));
 assert.match(css,/\) > \.restaurant-image > img \{\s*position: absolute;\s*inset: 0;/);
 assert.match(css,/\) > \.restaurant-image > img\[hidden\] \{ display: none !important; \}/);
});
