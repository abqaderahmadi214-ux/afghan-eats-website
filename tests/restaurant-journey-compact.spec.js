const {test,expect}=require('@playwright/test');
const path=require('node:path');
const fs=require('node:fs');
const restaurant={
  id:'compact-menu-restaurant',slug:'compact-menu-restaurant',
  name:'Herat Restaurant with a Long Descriptive Name',
  name_dari:'رستورانت نمونه با نام طولانی برای نمایش درست',
  city:'Herat',status:'pending',listing_mode:'directory',partnership_status:'prospect',public_menu_item_count:2,
  cuisine_tags:['Afghan','Kebab'],address:'Herat, Afghanistan',address_dari:'هرات، افغانستان',
  cover_image_url:'/assets/images/afghan-feast-small.webp',has_delivery:false,has_takeaway:false,is_open:false,
};
const menu={categories:[{id:'main',name:'Main dishes',name_dari:'غذاهای اصلی'}],
 items:[{id:'m1',category_id:'main',name:'Chicken kebab',name_dari:'کباب مرغ',price:250,is_available:true},
 {id:'m2',category_id:'main',name:'Kebab platter',name_dari:'سینی کباب',price:540,is_available:true}]};
async function prepare(page,language){
 await page.addInitScript(lang=>localStorage.setItem('ae_lang',lang),language);
 for(const file of ['fallback-restaurants.json','public-herat-directory.json','researched-herat-restaurants.json'])
  await page.route('**/data/'+file,route=>route.fulfill({json:[]}));
 await page.route('https://afghaneats-api.onrender.com/**',route=>{
  const endpoint=new URL(route.request().url()).pathname.split('/').pop();
  const data=endpoint==='restaurants.list'?[restaurant]:
    endpoint==='restaurants.getBrowseMenu'||endpoint==='restaurants.getMenu'?menu:
    endpoint==='platform.publicStatus'?{orderingEnabled:false}:[];
  return route.fulfill({json:{result:{data:{json:data}}},headers:{'Access-Control-Allow-Origin':'*'}});
 });
}
for (const lang of ['en','fa']) for(const width of [320,390,768,1280]) {
 test(`restaurant title is contained inside compact hero and menu spans available width (${lang} ${width}px)`,async({page})=>{
  await prepare(page,lang);
  await page.setViewportSize({width,height:900});
  await page.goto('/restaurant.html?id=compact-menu-restaurant');
  const hero=page.locator('#storeHero .store-hero');
  const title=hero.locator('h1');
  await expect(title).toHaveText(lang==='fa'?restaurant.name_dari:restaurant.name);
  await expect(page.locator('#menuContent')).toContainText(lang==='fa'?'کباب مرغ':'Chicken kebab');
  const dimensions=await page.evaluate(()=>{
   const rect=s=>{const q=document.querySelector(s).getBoundingClientRect();return {x:q.x,y:q.y,right:q.right,bottom:q.bottom,width:q.width,height:q.height}};
   return {hero:rect('#storeHero .store-hero'),title:rect('#storeHero h1'),content:rect('#menuContent'),layout:rect('.menu-layout'),scrollWidth:document.documentElement.scrollWidth};
  });
  expect(dimensions.title.y,'title stays inside hero top').toBeGreaterThanOrEqual(dimensions.hero.y-1);
  expect(dimensions.title.bottom,'title stays visible inside hero bottom').toBeLessThanOrEqual(dimensions.hero.bottom+1);
  expect(dimensions.title.x).toBeGreaterThanOrEqual(dimensions.hero.x-1);
  expect(dimensions.title.right).toBeLessThanOrEqual(dimensions.hero.right+1);
  expect(dimensions.content.width).toBeGreaterThanOrEqual(dimensions.layout.width-3);
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(width);
  await expect(page.locator('.add-btn:not([data-preview-id]):not([disabled]):not([aria-disabled="true"])')).toHaveCount(0);
  await expect(page.locator('[data-preview-id]').first()).toBeEnabled();
  await expect(page.locator('body')).toHaveAttribute('data-ordering-available','false');
  if(width===390||width===1280) {
   const dir=path.join(__dirname,'../test-results/afghan-eats-ux');fs.mkdirSync(dir,{recursive:true});
   await page.screenshot({path:path.join(dir,`detail-${lang}-${width}.png`),animations:'disabled'});
  }
 });
}
