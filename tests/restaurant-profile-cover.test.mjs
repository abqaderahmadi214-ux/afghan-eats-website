import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const app = read('../assets/app.js');
const between = (start,end) => app.slice(app.indexOf(start), app.indexOf(end,app.indexOf(start)));
const harness = (lang='en') => {
 const ctx = vm.createContext({lang,URL,location:{origin:'https://afghaneats.net'},HTMLImageElement:class {},document:{addEventListener(){}},
   esc:x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')});
 vm.runInContext([
   between('function safeMediaUrl(','function trustedRating('),
   between('function restaurantProfileCover(','function restaurantCard(')
 ].join('\n'),ctx);
 return ctx;
};
test('empty profile displays localized, text-readable cover in card and hero',()=>{
 const en=harness(),fa=harness('fa');
 assert.match(en.browseRestaurantMedia({}),/^<div class="ae-restaurant-profile-cover ae-restaurant-profile-cover--card media-fallback">/);
 assert.match(en.browseRestaurantMedia({}),/Afghan Eats.*New photo coming soon/);
 assert.match(fa.restaurantProfileCover('hero',false),/--hero media-fallback".*lang="fa" dir="rtl">عکس جدید به‌زودی اضافه می‌شود/);
 assert.match(app,/heroPlaceholder=restaurantProfileCover\('hero',Boolean\(image\)\)/);
});
test('existing cover, restaurant logo and gallery keep their existing precedence and fallback',()=>{
 const e=harness();
 const real={cover_image_url:'https://photos.example/cover.webp',logo_url:'https://photos.example/logo.webp',gallery_images:['https://photos.example/gallery.webp']};
 const html=e.browseRestaurantMedia(real);
 assert.match(html,/^<img src="https:\/\/photos\.example\/cover\.webp".*logo\.webp.*gallery\.webp/);
 assert.match(html,/--card media-fallback" hidden/);
 assert.match(e.browseRestaurantMedia({logo_url:real.logo_url}),/^<img src="https:\/\/photos\.example\/logo\.webp"/);
 assert.match(e.restaurantProfileCover('hero',true),/--hero media-fallback" hidden/);
});
test('photo failure keeps the genuine-source retry before showing the temporary cover',()=>{
 const e=harness();
 const fallback={hidden:true,classList:{contains:c=>c==='media-fallback'}};
 const element=vm.runInContext('new HTMLImageElement()',e);
 Object.assign(element,{hasAttribute:()=>true,dataset:{mediaFallbacks:'["https://photos.example/gallery.webp"]'},nextElementSibling:fallback});
 e.handleMediaError({target:element});
 assert.equal(element.src,'https://photos.example/gallery.webp');
 assert.equal(fallback.hidden,true);
 e.handleMediaError({target:element});
 assert.equal(element.hidden,true);
 assert.equal(fallback.hidden,false);
});
test('homepage, public directory and restaurant page load the art independently of menu images',()=>{
 const css=read('../assets/restaurant-profile-cover.css');
 assert.match(css,/restaurant-profile-coming-soon-v1\.webp/);
 assert.doesNotMatch(css,/\.menu-item/);
 for(const file of ['index.html','restaurants.html','restaurant.html']){
   const page=read('../'+file);
   assert.match(page,/restaurant-profile-cover\.css\?v=/);
   assert.match(page,/assets\/app\.js\?v=20261204-profile-cover/);
 }
});
