import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const app = read('../assets/app.js');
const between = (start,end) => app.slice(app.indexOf(start), app.indexOf(end,app.indexOf(start)));
const harness = (lang='en') => {
 const ctx = vm.createContext({lang,URL,location:{origin:'https://afghaneats.net'},HTMLImageElement:class {},document:{addEventListener(){}},
   esc:x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'),displayName:r=>r?.name||'Afghan Eats'});
 vm.runInContext([
   between('function safeMediaUrl(','function trustedRating('),
   between('function restaurantProfileCover(','function restaurantCard(')
 ].join('\n'),ctx);
 return ctx;
};
test('empty profile displays branded art without a coming-soon promise',()=>{
 const en=harness(),fa=harness('fa');
 assert.match(en.browseRestaurantMedia({}),/^<div class="ae-restaurant-profile-cover ae-restaurant-profile-cover--card media-fallback">/);
 assert.match(en.browseRestaurantMedia({}),/<svg class="ae-restaurant-profile-art" viewBox="0 0 1120 630"/);
 assert.match(en.browseRestaurantMedia({}),/Afghan Eats/);
 assert.equal(en.browseRestaurantMedia({}).includes('restaurant-profile-coming-soon-v1.webp'),false);
 assert.match(fa.restaurantProfileCover('hero',false),/--hero media-fallback.*Afghan Eats/);
 assert.doesNotMatch(en.browseRestaurantMedia({})+fa.restaurantProfileCover('hero',false),/coming soon|به‌زودی/i);
 assert.match(app,/heroPlaceholder=restaurantProfileCover\('hero',Boolean\(image\)\)/);
});
test('existing cover, restaurant logo and gallery keep their existing precedence and fallback',()=>{
 const e=harness();
 const real={cover_image_url:'https://photos.example/cover.webp',logo_url:'https://photos.example/logo.webp',gallery_images:['https://photos.example/gallery.webp']};
 const html=e.browseRestaurantMedia(real);
 assert.match(html,/^<img src="https:\/\/photos\.example\/cover\.webp".*gallery\.webp.*logo\.webp/);
 assert.match(html,/--card media-fallback" hidden/);
 assert.match(e.browseRestaurantMedia({logo_url:real.logo_url}),/^<img src="https:\/\/photos\.example\/logo\.webp"/);
 assert.match(e.restaurantProfileCover('hero',true),/--hero media-fallback" hidden/);
});
test('photo failure keeps the genuine-source retry before showing the temporary cover',()=>{
 const e=harness();
 const fallback={hidden:true,classList:{contains:c=>c==='media-fallback'}};
 const element=vm.runInContext('new HTMLImageElement()',e);
 Object.assign(element,{hasAttribute:()=>true,removeAttribute(){delete this.srcset},dataset:{mediaFallbacks:'["https://photos.example/gallery.webp"]'},nextElementSibling:fallback});
 e.handleMediaError({target:element});
 assert.equal(element.src,'https://photos.example/gallery.webp');
 assert.equal(fallback.hidden,true);
 e.handleMediaError({target:element});
 assert.equal(element.hidden,true);
 assert.equal(fallback.hidden,false);
});
test('restaurant photos display after loading at any size; only load errors advance to the next candidate',()=>{
 const e=harness();
 const fallback={hidden:true,classList:{contains:c=>c==='media-fallback'}};
 const low=vm.runInContext('new HTMLImageElement()',e);
 Object.assign(low,{hasAttribute:()=>true,dataset:{restaurantPhoto:'true',mediaFallbacks:'["https://photos.example/large.webp"]'},nextElementSibling:fallback,src:'https://photos.example/small.webp',naturalWidth:960,naturalHeight:750,hidden:false,style:{removeProperty(){}}});
 e.handleMediaLoad({target:low});
 assert.equal(low.src,'https://photos.example/small.webp');
 assert.equal(low.hidden,false);
 assert.equal(low.dataset.aeHdVerified,'true');
 assert.equal(fallback.hidden,true);
 const portrait=vm.runInContext('new HTMLImageElement()',e),portraitFallback={hidden:true,classList:{contains:c=>c==='media-fallback'}};
 Object.assign(portrait,{hasAttribute:()=>true,dataset:{restaurantPhoto:'true',mediaFallbacks:'[]'},nextElementSibling:portraitFallback,naturalWidth:675,naturalHeight:1200,hidden:false,style:{removeProperty(){}}});
 e.handleMediaLoad({target:portrait});
 assert.equal(portrait.hidden,false);
 assert.equal(portrait.dataset.aeHdVerified,'true');
 assert.equal(portraitFallback.hidden,true);
});
test('homepage, public directory and restaurant page load the art independently of menu images',()=>{
 const css=read('../assets/restaurant-profile-cover.css');
 assert.equal(css.includes('restaurant-profile-coming-soon-v1.webp'),false);
 assert.match(css,/\.ae-restaurant-profile-art/);
 assert.match(css,/radial-gradient/);
 assert.equal(app.includes('restaurant-profile-coming-soon-v1.webp'),false);
 assert.doesNotMatch(css,/\.menu-item/);
 assert.match(css,/restaurant-image > img\[hidden\]/);
 for(const file of ['index.html','restaurants.html','restaurant.html']){
   const page=read('../'+file);
   assert.match(page,/restaurant-profile-cover\.css\?v=/);
   assert.match(page,/assets\/app\.js\?v=20261225-logo-object-match/);
 }
});
