const {test,expect}=require('@playwright/test');
const base={name:'Preview Kitchen',name_dari:'آشپزخانه آزمایشی',status:'active',is_open:true,verification_status:'owner_confirmed',city:'Herat',district:'Gulha',has_delivery:true,has_takeaway:true};
const rows=[{id:'priced',name:'Kebab',name_dari:'کباب',price:250,is_available:false,category_id:'cat'},{id:'sizes',name:'Pizza',name_dari:'پیتزا',price:0,price_sizes:{small:150,large:300},category_id:'cat'},{id:'unknown',name:'Unknown',name_dari:'نامعلوم',price:null,category_id:'cat'}];
for(const [id,attrs,language,status] of [['test-restaurant',{},'en',false],['mawlana-restaurant',{menu_preview_only:true},'fa',false],['jumeirah-fast-food-herat',{name:'Jumeirah Fast Food',name_dari:'فست‌فود جمیرا',listing_mode:'directory',verification_status:'public_seeded',status:'pending',partnership_status:'prospect',public_menu_item_count:rows.length},'en',null]]){
 test('Local basket to disabled payment: '+id,async({page})=>{
  const calls=[];await page.route('https://afghaneats-api.onrender.com/api/trpc/**',async route=>{const req=route.request(),p=new URL(req.url()).pathname;if(req.method()!=='GET'||p.includes('/orders.'))calls.push(req.method()+' '+p);let data=[];if(p.endsWith('/platform.publicStatus')){if(status===null){await route.abort();return}data={orderingEnabled:status}}else if(p.endsWith('/restaurants.list'))data=[{...base,id,...attrs}];else if(p.endsWith('/restaurants.getMenu')||p.endsWith('/restaurants.getBrowseMenu'))data={items:rows,categories:[{id:'cat',name:'Food',name_dari:'غذا'}]};await route.fulfill({contentType:'application/json',body:JSON.stringify({result:{data:{json:data}}})})});
  await page.addInitScript(l=>localStorage.setItem('ae_lang',l),language);
  await page.goto('/restaurant.html?id='+id);
  if(attrs.listing_mode==='directory')await expect(page.locator('.directory-detail')).toBeVisible();
  const menu=page.locator('#menuContent');await expect(menu.locator('[data-preview-id="priced"]')).toBeEnabled();await expect(menu.locator('[data-preview-id="unknown"]')).toHaveCount(0);await expect(menu.locator('[data-dish-id="unknown"] .browse-add-btn')).toHaveAttribute('aria-disabled','true');
  await menu.locator('[data-preview-id="priced"]').click();await menu.locator('[data-preview-id="sizes"]').click();await expect(page.locator('dialog [data-preview-price="300"]')).toContainText(language==='fa'?'کلان':'Large');await page.locator('dialog [data-preview-price="300"]').click();
  await expect(page.locator('#aePreviewBasketBar')).toBeVisible();await page.locator('#aePreviewBasketBar a').click();await expect(page.locator('#aePreviewCheckout .ae-preview-row')).toHaveCount(2);
  await expect(page.locator('.ae-preview-total b')).toHaveText(language==='fa'?(550).toLocaleString('fa-AF')+' افغانی':'AFN 550');
  await page.locator('[data-step="2"]').click();await page.locator('[name="previewFulfillment"][value="pickup"]').check();await page.locator('[data-step="3"]').click();await expect(page.locator('#aePreviewPay')).toBeDisabled();await page.locator('#aePreviewPay').evaluate(el=>{el.disabled=false;el.click()});
  await expect(page.locator('form')).toHaveCount(0);
  expect(await page.evaluate(()=>[localStorage.getItem('ae_cart'),localStorage.getItem('ae_orders'),localStorage.getItem('ae_last_order')])).toEqual([null,null,null]);expect(calls).toEqual([]);
 });
}
