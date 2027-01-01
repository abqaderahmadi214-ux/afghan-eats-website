const $=(s,p=document)=>p.querySelector(s),$$=(s,p=document)=>[...p.querySelectorAll(s)];
let lang=localStorage.getItem('ae_lang')||'en',mode=localStorage.getItem('ae_mode')||'delivery';
let cart=JSON.parse(localStorage.getItem('ae_cart')||'[]'),favorites=JSON.parse(localStorage.getItem('ae_favorites')||'[]');
let restaurants=[],currentRestaurant=null,currentItem=null,currentMenuItems=[],restaurantResearchEntries=[];
const T={en:{home:'Home',restaurants:'Restaurants',orders:'Orders',account:'Account',partner:'For restaurants',rider:'For riders',hero:'Order food in Herat',sub:'Enter your address to see restaurants that deliver to you.',address:'Enter your area, street or landmark',search:'Find food',delivery:'Delivery',pickup:'Pickup',cuisines:'Browse by cuisine',popular:'Popular in Herat',seeall:'See all',open:'Open',closed:'Closed',min:'min',free:'Free delivery',feeTbd:'Fee at checkout',pickupOnly:'Pickup',reviews:'reviews',verified:'Verified',provisional:'Provisional data',illustrative:'',favorites:'Favorites',rating:'4+ stars',openNow:'Open now',clear:'Clear',recommended:'Recommended',fastest:'Fastest',fee:'Delivery fee',cart:'Your order',empty:'Your basket is empty',subtotal:'Subtotal',service:'Service fee',discount:'Discount',total:'Total',checkout:'Go to checkout',add:'Add',name:'Full name',phone:'Phone number',district:'District',address2:'Street / landmark',instructions:'Delivery instructions',payment:'Payment method',cash:'Cash on delivery',schedule:'Delivery time',asap:'As soon as possible',promo:'Promo code',apply:'Apply',place:'Place order',backend:'Live ordering is temporarily unavailable. Please try again shortly or contact Afghan Eats support.',track:'Track order',accepted:'Order accepted',preparing:'Restaurant is preparing your order',picked:'Rider picked up your order',way:'On the way',delivered:'Delivered',help:'Help',about:'About us',privacy:'Privacy',terms:'Terms',saved:'Saved addresses'},fa:{home:'خانه',restaurants:'رستورانت‌ها',orders:'سفارش‌ها',account:'حساب',partner:'برای رستورانت‌ها',rider:'برای پیک‌ها',hero:'سفارش غذا در هرات',sub:'آدرس خود را وارد کنید تا رستورانت‌های قابل ارسال را ببینید.',address:'ساحه، سرک یا نشانی نزدیک را وارد کنید',search:'پیدا کردن غذا',delivery:'ارسال',pickup:'دریافت حضوری',cuisines:'جستجو بر اساس دسته',popular:'محبوب در هرات',seeall:'مشاهده همه',open:'باز',closed:'بسته',min:'دقیقه',free:'ارسال رایگان',feeTbd:'هزینه هنگام ثبت سفارش',pickupOnly:'دریافت حضوری',reviews:'نظر',verified:'تأیید شده',provisional:'اطلاعات موقت',illustrative:'',favorites:'علاقه‌مندی‌ها',rating:'امتیاز ۴+',openNow:'اکنون باز',clear:'پاک کردن',recommended:'پیشنهادی',fastest:'سریع‌ترین',fee:'هزینه ارسال',cart:'سفارش شما',empty:'سبد شما خالی است',subtotal:'جمع فرعی',service:'هزینه خدمات',discount:'تخفیف',total:'مجموع',checkout:'رفتن به پرداخت',add:'افزودن',name:'نام کامل',phone:'شماره تماس',district:'ناحیه',address2:'سرک / نشانی نزدیک',instructions:'راهنمای تحویل',payment:'روش پرداخت',cash:'پرداخت نقدی هنگام تحویل',schedule:'زمان تحویل',asap:'در اولین فرصت',promo:'کد تخفیف',apply:'اعمال',place:'ثبت سفارش',backend:'سفارش آنلاین موقتاً در دسترس نیست. لطفاً کمی بعد دوباره تلاش کنید یا با پشتیبانی افغان ایتس تماس بگیرید.',track:'پیگیری سفارش',accepted:'سفارش پذیرفته شد',preparing:'رستورانت در حال آماده‌سازی سفارش شما است',picked:'پیک سفارش شما را تحویل گرفت',way:'در راه است',delivered:'تحویل شد',help:'راهنما',about:'درباره ما',privacy:'حریم خصوصی',terms:'شرایط',saved:'آدرس‌های ذخیره‌شده'}};
Object.assign(T.en,{sub:'Enter your address to find restaurants near you.',popular:'Restaurants in Herat',detailsConfirming:'Details being confirmed',photoPending:'Restaurant photo coming soon',addressCheck:'Add an address to check delivery',deliveryUnavailable:'Not available to this address',newListing:'New on Afghan Eats',feeTbd:'Address needed for fee',offline:'You are offline. You can still browse saved restaurant information, but live fees and ordering need a connection.',backOnline:'Connection restored. Live restaurant information is updating.',retry:'Try again',directoryListing:'Public listing',partnershipPending:'Partnership pending',orderingPending:'Ordering not active',contactRestaurant:'Call restaurant',lastChecked:'Public information checked',ownerPrompt:'Own or manage this restaurant? Submit a verified claim for this exact listing.',claimRestaurant:'Claim this restaurant',onlineMenuPending:'Online ordering will be added after the restaurant confirms its partnership.',directoryHeading:'More Herat restaurants',directoryIntro:'Public listings — contact the restaurant directly while Afghan Eats partnership details are confirmed.',publicMenu:'Public menu',publicMenuNotice:'These items and prices are shown for discovery only and may change. Afghan Eats ordering remains disabled.',pricePending:'Price needs confirmation',confirmedPartner:'Confirmed partner',menuPreview:'Menu preview',provisionalBadge:'Menu preview — ordering not yet confirmed',orderingNotActive:'Ordering not active',referencePrice:'',confirmedPrice:'',priceChecked:'',priceNotChecked:'',pricesReferenceNote:'',portion:'Portion',includedSides:'Included sides',ingredients:'Ingredients',allergens:'Allergens',confirmedDetails:'Confirmed by restaurant',menuPending:'Menu pending'});
Object.assign(T.fa,{sub:'آدرس خود را وارد کنید تا رستورانت‌های نزدیک را ببینید.',popular:'رستورانت‌های هرات',detailsConfirming:'جزئیات در حال تأیید',photoPending:'عکس رستورانت به‌زودی اضافه می‌شود',addressCheck:'برای بررسی ارسال، آدرس لازم است',deliveryUnavailable:'ارسال به این آدرس موجود نیست',newListing:'جدید در افغان ایتس',feeTbd:'برای هزینه ارسال، آدرس لازم است',offline:'اتصال اینترنت قطع است. معلومات ذخیره‌شده رستورانت‌ها قابل مشاهده است، اما هزینه زنده و ثبت سفارش به اینترنت نیاز دارد.',backOnline:'اتصال اینترنت برقرار شد. معلومات زنده رستورانت‌ها در حال به‌روزرسانی است.',retry:'تلاش دوباره',directoryListing:'فهرست عمومی',partnershipPending:'همکاری در حال تأیید',orderingPending:'سفارش فعال نیست',contactRestaurant:'تماس با رستورانت',lastChecked:'آخرین بررسی معلومات عمومی',ownerPrompt:'مالک یا مدیر این رستورانت هستید؟ برای همین فهرست درخواست تأییدشده بفرستید.',claimRestaurant:'درخواست مالکیت رستورانت',onlineMenuPending:'سفارش آنلاین پس از تأیید همکاری رستورانت اضافه می‌شود.',directoryHeading:'رستورانت‌های بیشتر هرات',directoryIntro:'فهرست‌های عمومی؛ تا زمان تأیید همکاری با افغان ایتس، مستقیماً با رستورانت تماس بگیرید.',publicMenu:'منوی عمومی',publicMenuNotice:'این آیتم‌ها و قیمت‌ها فقط برای مشاهده نمایش داده شده‌اند و ممکن است تغییر کنند. سفارش از افغان ایتس غیرفعال می‌ماند.',pricePending:'قیمت در حال تأیید است',confirmedPartner:'همکار تأییدشده',menuPreview:'پیش‌نمایش منو',provisionalBadge:'پیش‌نمایش منو — سفارش هنوز تأیید نشده است',orderingNotActive:'سفارش فعال نیست',referencePrice:'',confirmedPrice:'',priceChecked:'',priceNotChecked:'',pricesReferenceNote:'',portion:'اندازه/تعداد نفر',includedSides:'مخلفات همراه',ingredients:'مواد اولیه',allergens:'حساسیت‌زاها',confirmedDetails:'تأییدشده توسط رستورانت',menuPending:'منو در انتظار تأیید'});
const CUISINE_FA={Afghan:'افغانی',Traditional:'سنتی',Kebab:'کباب',Dizi:'دیزی','Kozeh Kebab':'کباب کوزه‌ای',Local:'محلی',International:'بین‌المللی','Fast Food':'فست‌فود',Pizza:'پیتزا',Burgers:'برگر',Sandwiches:'ساندویچ',Biryani:'بریانی','Turkish Doner':'دونر ترکی',Arabic:'عربی',Rice:'برنج',Qabeli:'قابلی','Rice Dishes':'غذاهای برنجی','Shinwari Afghan':'شینواری افغانی',Turkish:'ترکی',Doner:'دونر',Herati:'هراتی','Middle Eastern':'خاورمیانه‌ای',Café:'کافه',Cafe:'کافه',Snacks:'میان‌وعده',Beverages:'نوشیدنی',Takeaway:'بیرون‌بر','Tea House':'چایخانه',Sweets:'شیرینی',Shinwari:'شینواری',Iranian:'ایرانی',Karahi:'کرایی'};
const AREA_FA={'Herat City':'شهر هرات',Herat:'هرات',Jebrael:'جبرئیل',Injil:'انجیل',Guzara:'گذره','Tank Markaz':'تانک مرکز',Gulha:'گل‌ها','Gulha Circle':'چهارراه گل‌ها',Mustofiat:'مستوفیت','Airport Road':'جاده میدان هوایی','Bagh-e-Mellat':'باغ ملت','City Center':'مرکز شهر',Ferdousi:'فردوسی','Jade Mokhaberat':'جاده مخابرات','Pol Poshto':'پل پشتو','Bank-e-Khoon':'بانک خون',Ameriat:'آمریت',Roodaki:'رودکی','Bagh-e-Hazadi':'باغ آزادی','Shar-e-Now':'شهر نو','Park-e Taraqi':'پارک ترقی','Welayat Street':'سرک ولایت','Mahtab Street':'جاده مهتاب','64 Metre Road':'سرک ۶۴ متره','Garda Park':'پارک گردا',Garda:'گردا'};
const ADDRESS_FA={'mawlana-restaurant':'جاده مخابرات، بین فردوسی ۱۱ و ۱۳','char-fasl-restaurant':'چهارراه گل‌ها، ابتدای سرک شمالی','qoqnoos-restaurant':'سرک پل پشتو (جاده میدان هوایی)، جوار کلینیک انجیل','food-box-restaurant':'چهارراه مستوفیت، مقابل احمدشاه بابا ۷','parmis-restaurant':'تانک مرکز، نزدیک کابل بانک، قهرمان ملی ۱۶','new-mahtab-shinwari':'جاده بانک خون، مقابل کلینیک قمر','istanbul-doner-pizza':'ناحیه آمریت، مقابل کلینیک افغان سلامت','darbar-herat':'تانک مرکز، کنار نمایندگی سوپر کولا','isteqlal-restaurant':'باغ ملت، شاهراه رودکی','arghawan-restaurant':'چوک شهر هرات (مرکز شهر)','hazar-dastan-cafe':'سرک باغ آزادی','mahtab-restaurant':'شهر نو، جاده بانک خون، نبش سرک اسماعیل خان'};
function t(k){return T[lang]?.[k]||k}function money(n){return `؋ ${Number(n||0).toLocaleString(lang==='fa'?'fa-AF':'en-US',{maximumFractionDigits:2})}`}function cfg(){return window.AFGHAN_EATS_CONFIG||{}}
function orderingAvailable(){try{return typeof AEPLATFORM!=='undefined'&&AEPLATFORM.status?.orderingEnabled===true}catch(_){return false}}
function isConfirmedPartner(r){if(r?.is_provisional===true||r?.is_verified_listing===false)return false;if(r?.is_verified_listing===true)return true;return ['active_partner','approved'].includes(String(r?.partnership_status||'').toLowerCase())||['owner_confirmed','field_verified'].includes(String(r?.verification_status||'').toLowerCase())}
function isProvisionalListing(r){if(r?.is_provisional===true||r?.is_verified_listing===false)return true;if(typeof r?.is_provisional==='boolean'||typeof r?.is_verified_listing==='boolean')return false;return Boolean(r?.menu_preview_only)&&!isConfirmedPartner(r)}
function provisionalBadgeMarkup(r){return isProvisionalListing(r)?`<span class="provisional ae-provisional-badge" dir="auto"><span class="en-copy" lang="en" dir="ltr">Menu preview — ordering not yet confirmed</span><span class="fa-copy" lang="fa" dir="rtl">پیش‌نمایش منو — سفارش هنوز تأیید نشده است</span></span>`:''}
function cardMenuProvenance(r){if(typeof AEPLATFORM!=='undefined'&&AEPLATFORM.status?.orderingEnabled===false)return '';if(isProvisionalListing(r)||r?.menu_preview_only&&!isConfirmedPartner(r))return `<span class="ae-card-listing-note muted" title="${esc(t('provisionalBadge'))}">${esc(lang==='fa'?'پیش‌نمایش منو':'Menu preview')}</span>`;if(isDirectoryListing(r))return `<span class="ae-card-listing-note muted">${esc(lang==='fa'?'فقط مشاهدهٔ منو':'Menu only')}</span>`;return ''}
function listingKind(r){if(isProvisionalListing(r))return 'preview';if(isConfirmedPartner(r))return 'partner';if(isDirectoryListing(r))return 'public';if(r?.menu_preview_only)return 'preview';return 'public'}
function hasPricedMenuItems(items){return (Array.isArray(items)?items:[]).some(it=>Number(it?.price||0)>0||(it?.price_sizes&&typeof it.price_sizes==='object'&&Object.values(it.price_sizes).some(v=>Number(v)>0)))}
function isMenuPendingRestaurant(r){const items=Array.isArray(r?._items)?r._items:[],count=Number(r?.public_menu_item_count??r?.menu_item_count??0);if(items.length&&count>items.length)return false;return items.length?!hasPricedMenuItems(items):!(count>0)}
function listingLabel(r){const k=listingKind(r);if(isProvisionalListing(r))return t('provisionalBadge');if(k==='partner')return t('confirmedPartner');if(isMenuPendingRestaurant(r))return t('menuPending');return k==='preview'?t('menuPreview'):t('directoryListing')}
function isBrowseOnlyRestaurant(r){return !orderingAvailable()||!isOrderableRestaurant(r)||isDirectoryListing(r)||isProvisionalListing(r)||Boolean(r?.menu_preview_only)}
function applyLang(){document.body.classList.toggle('rtl',lang==='fa');document.documentElement.dir=lang==='fa'?'rtl':'ltr';document.documentElement.lang=lang==='fa'?'fa':'en';$$('[data-i18n]').forEach(e=>e.textContent=t(e.dataset.i18n));$$('[data-ph]').forEach(e=>e.placeholder=t(e.dataset.ph));$$('[data-ph-en][data-ph-fa]').forEach(e=>e.placeholder=lang==='fa'?e.dataset.phFa:e.dataset.phEn);$$('[data-en][data-fa]').forEach(e=>e.textContent=lang==='fa'?e.dataset.fa:e.dataset.en);$$('[data-aria-en][data-aria-fa]').forEach(e=>e.setAttribute('aria-label',lang==='fa'?e.dataset.ariaFa:e.dataset.ariaEn));if($('.lang')){const languageButton=$('.lang');languageButton.textContent=lang==='en'?'دری':'English';languageButton.setAttribute('aria-label',lang==='en'?'Switch language to Dari':'Switch language to English')}}
function toggleLang(){const next=lang==='en'?'fa':'en';localStorage.setItem('ae_lang',next);if(document.body?.hasAttribute('data-ae-application-language')){lang=next;applyLang();return;}location.reload()}function setMode(v,{silent=false}={}){mode=v;localStorage.setItem('ae_mode',v);$$('.mode-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.mode===v));const address=$('.address-box [name=address]');if(address)address.required=v==='delivery';if(!silent)window.dispatchEvent(new CustomEvent('ae:modechange',{detail:{mode:v}}));if(!silent&&restaurants.length&&$('#restaurantGrid'))renderRestaurantList()}
function saveAddress(f){const v=f.querySelector('[name=address]')?.value.trim();if(!v&&mode==='pickup'){localStorage.removeItem('ae_address');return true}if(!v)return false;localStorage.setItem('ae_address',v);return true}
function displayName(r){return lang==='fa'&&r?.name_dari?r.name_dari:r?.name||''}function displayDesc(r){return lang==='fa'&&r?.description_dari?r.description_dari:r?.description||''}function localCuisine(x){return lang==='fa'?(CUISINE_FA[x]||x):x}function cuisineText(r){return (r?.cuisine_tags||[]).map(localCuisine).join(' • ')}function areaText(v){return lang==='fa'?(AREA_FA[v]||v||''):v||''}function restaurantAddress(r){return lang==='fa'?(r?.address_dari||ADDRESS_FA[restaurantRouteId(r)]||areaText(r?.district||r?.neighborhood||r?.city)):r?.address||r?.district||''}
const FETCH_TIMEOUT_MS=10000;
async function fetchWithTimeout(url,options={},timeoutMs=FETCH_TIMEOUT_MS){const controller=new AbortController(),upstream=options.signal;let timedOut=false;const timer=setTimeout(()=>{timedOut=true;controller.abort()},timeoutMs);if(upstream){if(upstream.aborted)controller.abort();else upstream.addEventListener('abort',()=>controller.abort(),{once:true})}try{return await fetch(url,{...options,signal:controller.signal})}catch(error){if(timedOut){const timeoutError=new Error(`Request timed out after ${Math.round(timeoutMs/1000)} seconds.`);timeoutError.name='TimeoutError';throw timeoutError}throw error}finally{clearTimeout(timer)}}
async function trpcQuery(path,input){const b=cfg().apiBaseUrl;if(!b)throw new Error('API not configured');const q=encodeURIComponent(JSON.stringify({json:input??null}));const r=await fetchWithTimeout(`${b}/api/trpc/${path}?input=${q}`,{headers:{Accept:'application/json'}}),raw=await r.text();if(!r.ok){try{const j=JSON.parse(raw);throw new Error(j?.error?.json?.message||j?.error?.message||`API ${r.status}`)}catch(e){if(e instanceof Error&&e.message!==raw)throw e;throw new Error(raw||`API ${r.status}`)}}const j=JSON.parse(raw);return j?.result?.data?.json??j?.result?.data??j}
function checkoutRequestKey(){let key=sessionStorage.getItem('ae_order_request_id');if(!key){key=globalThis.crypto?.randomUUID?.()||`ae-${Date.now()}-${Math.random().toString(36).slice(2)}`;sessionStorage.setItem('ae_order_request_id',key)}return key}
function apiErrorMessage(raw,status){try{const d=JSON.parse(raw);return d?.error?.json?.message||d?.error?.message||`Request failed (${status})`}catch{return raw||`Request failed (${status})`}}
async function trpcMutation(path,input){const b=cfg().apiBaseUrl;if(!b)throw new Error('API not configured');const headers={'Content-Type':'application/json',Accept:'application/json'},token=sessionStorage.getItem('ae_customer_token')||localStorage.getItem('ae_customer_token')||'';if(token)headers.Authorization=`Bearer ${token}`;let payload=input;if(path==='orders.place'&&!payload?.clientRequestId)payload={...payload,clientRequestId:checkoutRequestKey()};const r=await fetch(`${b}/api/trpc/${path}`,{method:'POST',headers,body:JSON.stringify({json:payload})}),raw=await r.text();if(!r.ok)throw new Error(apiErrorMessage(raw,r.status));let j;try{j=JSON.parse(raw)}catch{throw new Error('The order server returned an unreadable response.')}const result=j?.result?.data?.json??j?.result?.data??j;if(path==='orders.place'&&result?.success)sessionStorage.removeItem('ae_order_request_id');return result}
function normalizeResearchText(value){return String(value||'').trim().toLowerCase().replace(/[\u200c\u200f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ')}
function phoneResearchKey(value){const digits=String(value||'').replace(/\D/g,'');return digits.length>=9?digits.slice(-9):digits}
function researchEntryFor(r){
  const names=[r?.name,r?.name_dari].map(normalizeResearchText).filter(Boolean),phones=[r?.phone,r?.phone2,...(Array.isArray(r?.phone_numbers)?r.phone_numbers:[])].map(phoneResearchKey).filter(Boolean);
  return restaurantResearchEntries.find(entry=>{
    const meta=entry?.restaurant||{},aliases=[meta.name,meta.name_dari,...(Array.isArray(meta.aliases)?meta.aliases:[])].map(normalizeResearchText).filter(Boolean),researchPhones=(Array.isArray(meta.phones)?meta.phones:[]).map(phoneResearchKey).filter(Boolean);
    return names.some(name=>aliases.includes(name))||phones.some(phone=>researchPhones.includes(phone));
  })||null
}
function enrichRestaurantResearch(r){
  const entry=researchEntryFor(r);if(!entry)return r;
  const meta=entry.restaurant||{},verified=isConfirmedPartner(r),liveGallery=Array.isArray(r?.gallery_images)?r.gallery_images.filter(Boolean):[];
  return {...r,
    name_dari:r?.name_dari||meta.name_dari||null,
    location:r?.location||meta.location||null,
    cover_image_url:r?.cover_image_url||meta.cover_image_url||null,
    logo_url:r?.logo_url||meta.logo_url||null,
    gallery_images:liveGallery.length?liveGallery:(Array.isArray(meta.gallery_images)?meta.gallery_images:[]),
    instagram_url:r?.instagram_url||meta.instagram_url||null,
    facebook_url:r?.facebook_url||meta.facebook_url||null,
    whatsapp_number:r?.whatsapp_number||meta.whatsapp_number||null,
    public_media_source_url:r?.public_media_source_url||meta.public_media_source_url||null,
    public_menu_source_label:r?.public_menu_source_label||meta.public_menu_source_label||null,
    public_menu_source_url:r?.public_menu_source_url||meta.public_menu_source_url||null,
    public_menu_checked_at:r?.public_menu_checked_at||meta.public_menu_checked_at||null,
    phone:r?.phone||(Array.isArray(meta.phones)&&meta.phones[0])||meta.phone||r?.phone||null,
    opening_hours_text:r?.opening_hours_text||meta.opening_hours_text||null,
    source_label:r?.source_label||meta.source_label||null,
    external_rating:r?.external_rating??meta.external_rating??r?.external_rating??null,
    rating:r?.rating??meta.rating??r?.rating??null,
    menu_preview_only:verified?false:Boolean(isProvisionalListing(r)||(r?.menu_preview_only??meta.menu_preview_only)),
    _categories:Array.isArray(r?._categories)&&r._categories.length?r._categories:(entry.categories||[]),
    _items:(()=>{const srcItems=Array.isArray(r?._items)&&r._items.length?r._items:(entry.items||[]);const refItems=Array.isArray(entry.items)?entry.items:[];if(!refItems.length)return srcItems;const byId=new Map(refItems.filter(x=>x?.id).map(x=>[String(x.id),x]));const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();const byName=new Map(refItems.filter(x=>x?.name).map(x=>[norm(x.name),x]));return srcItems.map(it=>{if(!it||it.description||it.description_dari)return it;const ref=byId.get(String(it.id||''))||byName.get(norm(it.name));if(!ref||(!ref.description&&!ref.description_dari))return it;return{...it,description:it.description||ref.description||'',description_dari:it.description_dari||ref.description_dari||''}})})()
  }
}
function fallbackRestaurants(entries){return(Array.isArray(entries)?entries:[]).map(x=>enrichRestaurantResearch({...x.restaurant,public_slug:x?.restaurant?.public_slug||x?.restaurant?.slug||x?.restaurant?.id||null,_categories:x.categories||[],_items:x.items||[]}))}
function restaurantKey(r){return String(r?.id||r?.slug||r?.name||'').trim().toLowerCase()}
function restaurantNameKey(r){return String(r?.name||'').trim().toLowerCase()}
function restaurantRouteId(r){return String(r?.slug||r?.public_slug||r?.id||'')}
function matchesRestaurantRoute(r,value){const key=String(value||'').trim().toLowerCase();return Boolean(key&&[r?.id,r?.slug,r?.public_slug].some(candidate=>String(candidate||'').trim().toLowerCase()===key))}
function isCustomerVisibleRestaurant(r){return !/\b(?:test|demo|sample|dummy|qa)\b/i.test(String(r?.name||''))}
function mergeLiveRestaurants(live,fallback){const seeds=fallbackRestaurants(fallback),byName=new Map(seeds.map(x=>[restaurantNameKey(x),x])),hiddenLive=live.filter(r=>String(r?.application_status||'').toLowerCase()==='rejected'),hiddenIds=new Set(hiddenLive.map(restaurantKey)),hiddenNames=new Set(hiddenLive.map(restaurantNameKey)),visibleLive=live.filter(r=>!hiddenLive.includes(r)),seenIds=new Set(),seenNames=new Set();const liveRows=visibleLive.map(r=>{const seed=byName.get(restaurantNameKey(r)),{_categories:seedCategories,_items:seedItems,...seedMeta}=seed||{},verified=isConfirmedPartner(r),merged=seed?{...seedMeta,...r,public_slug:r.slug||seedMeta.public_slug||seedMeta.slug||seedMeta.id||null,cover_image_url:r.cover_image_url||seedMeta.cover_image_url||null,logo_url:r.logo_url||seedMeta.logo_url||null,phone:r.phone||seedMeta.phone||null,phone_numbers:(Array.isArray(r.phone_numbers)&&r.phone_numbers.length?r.phone_numbers:(Array.isArray(seedMeta.phone_numbers)?seedMeta.phone_numbers:null)),opening_hours_text:r.opening_hours_text||seedMeta.opening_hours_text||null,source_label:r.source_label||seedMeta.source_label||null,external_rating:r.external_rating??seedMeta.external_rating??null,menu_preview_only:verified?false:Boolean(isProvisionalListing(r)||(r.menu_preview_only??seedMeta.menu_preview_only)),_categories:Array.isArray(r._categories)&&r._categories.length?r._categories:(seedCategories||[]),_items:Array.isArray(r._items)&&r._items.length?r._items:(seedItems||[])}:{...r,public_slug:r.slug||r.id||null},enriched=enrichRestaurantResearch(merged);seenIds.add(restaurantKey(enriched));seenNames.add(restaurantNameKey(enriched));return enriched});for(const row of visibleLive){const current=liveRows.find(r=>r.id===row.id),count=row.public_menu_item_count??row.menu_preview_item_count??row.menu_item_count;if(current&&Array.isArray(row._items)&&count!=null&&Number(count)===row._items.length)current._aePublishedMenuItems=row._items;}return[...liveRows,...seeds.filter(seed=>!hiddenIds.has(restaurantKey(seed))&&!hiddenNames.has(restaurantNameKey(seed))&&!seenIds.has(restaurantKey(seed))&&!seenNames.has(restaurantNameKey(seed)))]}
function aeNormalizeDiscoveryText(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase()
    .replace(/[\u061c\u200c-\u200f\u0640\u064b-\u065f\u0670]/g, '')
    .replace(/ك/g, 'ک').replace(/[يى]/g, 'ی')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
function aeNormalizeFoodSearch(value) {
  return aeNormalizeDiscoveryText(value)
    .replace(/\b(?:kabob|kababs?|kebabs?)\b/g, 'kebab')
    .replace(/\b(?:qabili|kabuli|qabuli)\b/g, 'qabuli')
    .replace(/\b(?:pulao|pilau|palaw|palau)\b/g, 'palaw')
    .replace(/\b(?:manto|mantoo)\b/g, 'mantu');
}

// Maintained from reviewed public menu titles; see scripts/review-public-food-index.mjs.
// The snapshot is browse evidence only, not current stock or ordering eligibility.
const AE_PUBLIC_FOOD_INDEX = {"date":"2026-12-31","scope":"Afghan Eats public Herat menus","sources":["restaurants.getMenu","restaurants.getBrowseMenu","/data/public-herat-directory.json","/data/public-beverage-directory-delta.json"],"menusReviewed":23,"ids":{"kebab":["3468d9fe-52be-41a5-9a24-8b0279cb4ff8","683181f3-eac8-4b8e-b609-6007e10a69e7","8213b74f-3680-44c8-871a-783302bffbf5","9b3eed54-f239-4d6c-9cc9-9bf10bee3413","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","burger-masoud-herat","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","d490f576-1690-42c9-a548-c58831a07b9c","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","fe1d445c-0f51-4236-93f5-d552a94badcf","pizza-99-herat","shah-restaurant-herat"],"qabuli":["683181f3-eac8-4b8e-b609-6007e10a69e7","8213b74f-3680-44c8-871a-783302bffbf5","9b3eed54-f239-4d6c-9cc9-9bf10bee3413","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","d490f576-1690-42c9-a548-c58831a07b9c","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","fe1d445c-0f51-4236-93f5-d552a94badcf","maza-biryani-herat","pizza-99-herat","shah-restaurant-herat"],"mantu":["683181f3-eac8-4b8e-b609-6007e10a69e7","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","jumeirah-fast-food-herat"],"pizza":["3468d9fe-52be-41a5-9a24-8b0279cb4ff8","50-50-restaurant","683181f3-eac8-4b8e-b609-6007e10a69e7","8213b74f-3680-44c8-871a-783302bffbf5","9b3eed54-f239-4d6c-9cc9-9bf10bee3413","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","burger-masoud-herat","char-fasl-food-complex","dee417e2-7c95-4b4a-8683-0034cec2dccc","dehkadeh-fast-food","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","fe1d445c-0f51-4236-93f5-d552a94badcf","jumeirah-fast-food-herat","lala-omid-fast-food","mr-burger-herat","pizza-99-herat","shah-restaurant-herat"],"karahi":["683181f3-eac8-4b8e-b609-6007e10a69e7","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","char-fasl-food-complex","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","maza-biryani-herat","shah-restaurant-herat"],"burger":["50-50-restaurant","8213b74f-3680-44c8-871a-783302bffbf5","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","burger-masoud-herat","char-fasl-food-complex","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","dehkadeh-fast-food","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","fe1d445c-0f51-4236-93f5-d552a94badcf","jaspin-burger-pizza","jumeirah-fast-food-herat","lala-omid-fast-food","maza-biryani-herat","mr-burger-herat","pizza-99-herat","shah-restaurant-herat"],"doner":["3468d9fe-52be-41a5-9a24-8b0279cb4ff8","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2"],"iceCream":["d273c5f8-d994-4f29-8f1b-fd36851d42d1"],"sweets":["50-50-restaurant","d273c5f8-d994-4f29-8f1b-fd36851d42d1","jumeirah-fast-food-herat"],"chicken":["683181f3-eac8-4b8e-b609-6007e10a69e7","8213b74f-3680-44c8-871a-783302bffbf5","9b3eed54-f239-4d6c-9cc9-9bf10bee3413","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","d490f576-1690-42c9-a548-c58831a07b9c","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","fe1d445c-0f51-4236-93f5-d552a94badcf","jaspin-burger-pizza","maza-biryani-herat","mr-burger-herat","pizza-99-herat","shah-restaurant-herat"],"soup":["lala-omid-fast-food","shah-restaurant-herat"],"sandwich":["50-50-restaurant","8213b74f-3680-44c8-871a-783302bffbf5","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","burger-masoud-herat","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dehkadeh-fast-food","jumeirah-fast-food-herat","pizza-99-herat","shah-restaurant-herat"],"shawarma":["50-50-restaurant","char-fasl-food-complex","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","jumeirah-fast-food-herat","shah-restaurant-herat"],"biryani":["683181f3-eac8-4b8e-b609-6007e10a69e7","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","fe1d445c-0f51-4236-93f5-d552a94badcf","maza-biryani-herat"],"rice":["683181f3-eac8-4b8e-b609-6007e10a69e7","8213b74f-3680-44c8-871a-783302bffbf5","9b3eed54-f239-4d6c-9cc9-9bf10bee3413","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","d490f576-1690-42c9-a548-c58831a07b9c","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","fe1d445c-0f51-4236-93f5-d552a94badcf","maza-biryani-herat","pizza-99-herat","shah-restaurant-herat"],"drinks":["3468d9fe-52be-41a5-9a24-8b0279cb4ff8","50-50-restaurant","683181f3-eac8-4b8e-b609-6007e10a69e7","8213b74f-3680-44c8-871a-783302bffbf5","9b3eed54-f239-4d6c-9cc9-9bf10bee3413","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","burger-masoud-herat","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","d490f576-1690-42c9-a548-c58831a07b9c","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","dehkadeh-fast-food","e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2","f0c6fbb1-7e3c-4989-b745-feefa717cc2b","fe1d445c-0f51-4236-93f5-d552a94badcf","jaspin-burger-pizza","jumeirah-fast-food-herat","lala-omid-fast-food","maza-biryani-herat","mr-burger-herat","pizza-99-herat","shah-restaurant-herat"],"pasta":["char-fasl-food-complex","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","jumeirah-fast-food-herat","lala-omid-fast-food","shah-restaurant-herat"],"fries":["8213b74f-3680-44c8-871a-783302bffbf5","a0af9735-5ea0-4dde-aa44-0c5fbb208c2b","char-fasl-food-complex","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","dee417e2-7c95-4b4a-8683-0034cec2dccc","lala-omid-fast-food","maza-biryani-herat","mr-burger-herat","pizza-99-herat","shah-restaurant-herat"],"salad":["8213b74f-3680-44c8-871a-783302bffbf5","char-fasl-food-complex","d273c5f8-d994-4f29-8f1b-fd36851d42d1","d6003f47-34b0-4b36-9aa9-d7b684da3fd1","shah-restaurant-herat"],"ashak":["jumeirah-fast-food-herat"]}};
const AE_PUBLIC_FOOD_RULES = {
 kebab:  [/\b(?:k[ae]b[ao]bs?|kebap|shashlik|shishlik|koobideh|kubideh)\b/,/(?:^| )(کباب|کوبیده|شیشلیک)(?: |$)/],
 qabuli: [/\b(?:q[au]b[euai]li|k[au]b[aeui]li)\b/,/(?:^| )(قابلی|کابلی)(?: |$)/],
 mantu:  [/\b(?:mantu|mantoo|manto)\b/,/(?:^| )(منتو|مانتو)(?: |$)/],
 pizza:  [/\bpizzas?\b/,/(?:^| )(پیتزا|پیزا)(?: |$)/],
 karahi: [/\b(?:karahi|karai|karhai|karayee|kerahi|karayi|karay|karayi|kadai)\b/,/(?:^| )(کرایی|کرای|کراهی)(?: |$)/],
 burger: [/\b(?:hamburgers?|cheeseburgers?|burgers?)\b/,/(?:^| )(برگر)(?: |$)/],
 doner:  [/\b(?:d[oö]ners?|donairs?|d[oö]n[eé]r)\b/,/(?:^| )(دونر)(?: |$)/],
 iceCream:[/\b(?:ice cream|gelato|bastani|icecream)\b/,/(?:^| )(بستنی)(?: |$)/],
 sweets: [/\b(?:cake|desserts?|sweets?|ice cream|gelato|bastani|falooda|icecream|baklava|pudding|brownies?|donuts?|doughnuts?|halwa|custard|cakelets?)\b/,/(?:^| )(کیک|دسر|شیرینی|بستنی|فالوده|باقلوا|پودینگ|براونی|دونات|حلوا)(?: |$)/],

 chicken:[/\b(?:chickens?|joojeh|jujeh|jojeh|jooleh|murgh|morgh|poultry)\b/,/(?:^| )(مرغ|جوجه|چکن|چیکن|جکن)(?: |$)/],
 soup:[/\b(?:soups?|aash|ash)\b/,/(?:^| )(سوپ|آش)(?: |$)/],
 sandwich:[/\b(?:sandwich(?:es)?|hot dogs?)\b/,/(?:^| )(ساندویچ|هاتداگ|هات داگ)(?: |$)/],
 shawarma:[/\b(?:shawarma|shawerma|shwarma|shaurma|shoarma)\b/,/(?:^| )(شاورما|شاورمای|شورمه|شرمه)(?: |$)/],
 biryani:[/\b(?:biryani|biriyani|biriani|briyani)\b/,/(?:^| )(بریانی)(?: |$)/],
 rice:[/\b(?:rice|q[au]b[euai]li|k[au]b[aeui]li|palaw|pulao|pilau|pilaf|polo|chelow|chelo|challow|chalaw|chalo|biryani|biriyani|kichiri|kichri|kateh)\b/,/(?:^| )(برنج|پلو|چلو|قابلی|کابلی|بریانی|کیچری|کیچیری|کچیری|کته)(?: |$)/],
 drinks:[/\b(?:drinks?|beverages?|tea|coffee|juice|smoothies?|milkshakes?|shakes?|doogh|lassi|lemonade|mojito|mocktails?|espresso|latte|cappuccino|nescafe|mocha|pepsi|cola|sprite|fanta|mineral water|bottled water|banana milk|packaged milk)\b/,/(?:^| )(نوشابه|نوشیدنی|چای|قهوه|آبمیوه|آب میوه|آب معدنی|دوغ|اسموتی|شیک|نسکافه|کاپوچینو|اسپرسو|لاته|موهیتو|لیموناد|پپسی|پیپسی)(?: |$)/],
 pasta:[/\b(?:pasta|lasagna|lasagne|spaghetti|macaroni)\b/,/(?:^| )(پاستا|لازانیا|اسپاگتی|ماکارونی)(?: |$)/],
 fries:[/\b(?:fries|chips)\b/,/(?:^| )(چپس|چیپس)(?: |$)/],
 salad:[/\bsalads?\b/,/(?:^| )سالاد(?: |$)/],
 ashak:[/\b(?:ashak|aashak)\b/,/(?:^| )آشک(?: |$)/],
};
const AE_PUBLIC_FOOD_EXCLUSIONS = {
 chicken:[/\b(?:pizza|burger|sandwich|pasta|shawarma|doner)\b/,/(?:^| )(پیتزا|پیتزای|برگر|ساندویچ|پاستا|شاورما|شورمه|شرمه|دونر)(?: |$)/],
 drinks:[/\b(?:cake|desserts?|pizza|burger|sandwich|milk ice)\b/,/(?:^| )(کیک|دسر|پیتزا|برگر|ساندویچ|شیر یخ)(?: |$)/],
 rice:[/\b(?:pizza|burger|sandwich)\b/,/(?:^| )(پیتزا|پیتزای|برگر|ساندویچ)(?: |$)/],
 fries:[/\b(?:burger|sandwich|pizza)\b/,/(?:^| )(برگر|ساندویچ|پیتزا|پیتزای)(?: |$)/],
};
const AE_PUBLIC_FOOD_ALIASES = new Map(Object.entries({
  kebab:'kebab',کباب:'kebab',qabuli:'qabuli',قابلی:'qabuli',کابلی:'qabuli',
  mantu:'mantu',منتو:'mantu',مانتو:'mantu',pizza:'pizza',پیتزا:'pizza',پیزا:'pizza',
  karahi:'karahi',karai:'karahi',karhay:'karahi',کرایی:'karahi',کرای:'karahi',کراهی:'karahi',
  burger:'burger',برگر:'burger',doner:'doner','döner':'doner',دونر:'doner',
  'ice cream':'iceCream',icecream:'iceCream',بستنی:'iceCream',sweets:'sweets',شیرینی:'sweets',dessert:'sweets',desserts:'sweets',دسر:'sweets',burgers:'burger',
  chicken:'chicken','chicken mains':'chicken','chicken dishes':'chicken',مرغ:'chicken','غذاهای مرغ':'chicken',
  soup:'soup',soups:'soup',سوپ:'soup',
  sandwich:'sandwich',sandwiches:'sandwich',ساندویچ:'sandwich',
  shawarma:'shawarma',شاورما:'shawarma',شورمه:'shawarma',شرمه:'shawarma',
  biryani:'biryani',بریانی:'biryani',
  rice:'rice','rice dishes':'rice',palaw:'rice',پلو:'rice',برنج:'rice','پلو و برنج':'rice',
  drinks:'drinks',drink:'drinks',beverages:'drinks',نوشیدنی:'drinks','نوشیدنی ها':'drinks',نوشیدنیها:'drinks',
  pasta:'pasta',پاستا:'pasta',fries:'fries','french fries':'fries',chips:'fries',چپس:'fries',چیپس:'fries',
  salad:'salad',salads:'salad',سالاد:'salad',ashak:'ashak',آشک:'ashak'
}));
function aePublishedFoodKey(query){return AE_PUBLIC_FOOD_ALIASES.get(aeNormalizeFoodSearch(query))||''}
function aePublishedFoodItemMatches(item,key){
  const state=String(item?.status||'').trim().toLowerCase();
  if(!item||item.archived_at||item.is_archived||item.archived||item.hidden||item.is_hidden||item.deleted_at||['archived','hidden','deleted','rejected'].includes(state))return false;
  const titleMatches=rule=>rule.test(aeNormalizeDiscoveryText(item.name))||rule.test(aeNormalizeDiscoveryText(item.name_dari));
  return !(AE_PUBLIC_FOOD_EXCLUSIONS[key]||[]).some(titleMatches)&&(AE_PUBLIC_FOOD_RULES[key]||[]).some(titleMatches);
}
function aePublishedFoodMatch(r,key){
  if(!r||!isCustomerVisibleRestaurant(r)||r.archived_at||r.is_archived||r.hidden||r.is_hidden||[r.status,r.application_status,r.partner_status,r.partner_application_status].some(s=>['archived','hidden','deleted','rejected','declined','suspended','disabled'].includes(String(s||'').trim().toLowerCase())))return false;
  const count=r.public_menu_item_count??r.menu_preview_item_count??r.menu_item_count;
  if(count!=null&&Number(count)<=0)return false;
  // An authoritative full public menu supersedes the audit; fallback _items attached to live rows are incomplete.
  const menu=Array.isArray(r._aePublishedMenuItems)?r._aePublishedMenuItems:((isDirectoryListing(r)&&Array.isArray(r._items))?r._items:null);
  if(menu)return menu.some(item=>aePublishedFoodItemMatches(item,key));
  return Boolean(AE_PUBLIC_FOOD_INDEX.ids[key]?.includes(String(r.id||'')));
}
function renderHomeRestaurantGrid(){
  const grid=$('#homeRestaurants');if(!grid)return;
  const state=window.aeHomeRestaurantCatalogState,fa=lang==='fa';
  if(state==='loading'){
    if(grid.getAttribute('aria-busy')!=='true'){grid.setAttribute('aria-busy','true');grid.innerHTML='<p role="status">'+(fa?'در حال بارگیری رستورانت‌ها…':'Loading restaurants…')+'</p>'}
    return;
  }
  const rows=state==='ready'?restaurants.filter(isCustomerVisibleRestaurant).sort(compareRecommended).slice(0,6):[];
  if(rows.length){renderCards('#homeRestaurants',rows);return}
  grid.removeAttribute('aria-busy');
  if(state==='ready'){
    grid.innerHTML='<div class="ae-empty-state" role="status"><p>'+(fa?'در حال حاضر منوی رستورانتی برای مشاهده موجود نیست.':'No restaurant menus are currently available to browse.')+'</p><a href="/restaurants">'+(fa?'دیدن همهٔ رستورانت‌ها':'Browse all restaurants')+'</a></div>';return;
  }
  const retry=state==='error'?'<button class="btn" type="button" onclick="refreshLiveRestaurants()">'+esc(t('retry'))+'</button> ':'';
  grid.innerHTML='<div class="ae-empty-state" role="status"><p>'+(fa?'فهرست رستورانت‌ها بارگیری نشد.':'The restaurant list couldn’t be loaded.')+'</p>'+retry+'<a href="/restaurants">'+(fa?'دیدن همهٔ رستورانت‌ها':'Browse all restaurants')+'</a></div>';
}
function renderRestaurantSurfaces(){renderHomeRestaurantGrid();renderRestaurantList();renderAddressContext();window.dispatchEvent(new Event('ae:catalog-rendered'))}
let restaurantDataPromise=null,restaurantRefreshPromise=null,restaurantFallbackEntries=[],restaurantDataTimeoutError=null;
// The public beverage release is a narrow companion to the original directory.
// A missing, stale, or malformed delta must never erase or overwrite existing listings.
function aeApplyPublicBeverageDirectoryDelta(directory, delta) {
  if (!Array.isArray(directory) || delta?.schema !== 'afghan-eats-public-beverage-directory-v1' || !Array.isArray(delta.menus) || delta.menus.length !== 7) return directory;
  const fields=['id','name','name_dari','price','category_id'];
  const seen=new Set(), changes=new Map();
  for (const scope of delta.menus) {
    const rid=String(scope?.restaurantId||'');
    const base=directory.find(x=>x?.restaurant?.id===rid);
    if (!rid || seen.has(rid) || !base || !Array.isArray(base.items) || !Array.isArray(base.categories) || base.items.length!==scope.expectedCount || !Array.isArray(scope.items) || scope.items.length>14) return directory;
    seen.add(rid);
    const cats=base.categories.slice(), rows=new Map(base.items.map(i=>[i.id,i]));
    if (rows.size!==base.items.length) return directory;
    const category=scope.newCategory;
    if (category!==null) {
      if (!category?.id || category.restaurant_id!==rid || category.name!=='Drinks' || cats.some(c=>c.id===category.id)) return directory;
      cats.push(category);
    }
    const itemSeen=new Set();
    for (const entry of scope.items) {
      const next=entry?.next,id=String(next?.id||'');
      if (!id || itemSeen.has(id) || typeof next.name!=='string' || typeof next.name_dari!=='string' || ![10,20,30,40,50].includes(next.price) || !cats.some(c=>c.id===next.category_id)) return directory;
      itemSeen.add(id);
      const prev=rows.get(id);
      if (entry.expected===null) {
        if (prev || next.restaurant_id!==rid || next.is_available!==false || next.image_url || next.description || next.description_dari || next.price_sizes || [...rows.values()].some(i=>String(i.name||'').trim().toLowerCase()===next.name.trim().toLowerCase())) return directory;
        rows.set(id,next);
      } else {
        const sizeCorrection=rid==='dehkadeh-fast-food'&&['dk-water','dk-soft-drink'].includes(id);
        const expectedFields=sizeCorrection?[...fields,'price_sizes']:fields;
        if (!prev || expectedFields.some(k=>JSON.stringify(prev[k]??null)!==JSON.stringify(entry.expected?.[k]??null)) || expectedFields.some(k=>!Object.prototype.hasOwnProperty.call(next,k)) || Object.keys(next).some(k=>!expectedFields.includes(k)) || (sizeCorrection&&JSON.stringify(next.price_sizes)!=='[10]')) return directory;
        rows.set(id,{...prev,...next});
      }
    }
    changes.set(rid,{...base,categories:cats,items:[...rows.values()]});
  }
  return directory.map(x=>changes.get(x?.restaurant?.id)||x);
}
async function loadRestaurantSeeds(){const urls=['/data/fallback-restaurants.json','/data/public-herat-directory.json'];const deltaRequest=fetchWithTimeout('/data/public-beverage-directory-delta.json?v=20261231-v1',{cache:'no-store'},3500).then(r=>r.ok?r.json():null).catch(()=>null);const sources=await Promise.all(urls.map(async url=>{try{const response=await fetchWithTimeout(url,{cache:'no-store'});return response.ok?await response.json():[]}catch(error){if(error?.name==='TimeoutError')restaurantDataTimeoutError=restaurantDataTimeoutError||error;console.warn('Restaurant fallback unavailable',url,error);return[]}}));const delta=await deltaRequest;if(delta)sources[1]=aeApplyPublicBeverageDirectoryDelta(sources[1],delta);return sources.flat().filter(Boolean)}
async function loadRestaurantResearch(){try{const response=await fetchWithTimeout('/data/researched-herat-restaurants.json',{cache:'no-store'});const data=response.ok?await response.json():[];restaurantResearchEntries=Array.isArray(data)?data:[]}catch(error){if(error?.name==='TimeoutError')restaurantDataTimeoutError=restaurantDataTimeoutError||error;console.warn('Restaurant public research unavailable',error);restaurantResearchEntries=[]}return restaurantResearchEntries}
async function refreshLiveRestaurants(fallback=restaurantFallbackEntries){if(restaurantRefreshPromise)return restaurantRefreshPromise;restaurantRefreshPromise=trpcQuery('restaurants.list',{}).then(async live=>{if(Array.isArray(live)&&live.length){restaurants=mergeLiveRestaurants(live,fallback);deliveryContextPromise=null;renderRestaurantSurfaces();await hydrateDeliveryContext();renderRestaurantSurfaces();window.dispatchEvent(new CustomEvent('ae:restaurantsrefreshed',{detail:{count:restaurants.length}}))}return restaurants}).catch(error=>(console.warn('Live restaurant API unavailable',error),restaurants)).finally(()=>{restaurantRefreshPromise=null});return restaurantRefreshPromise}
async function loadData(){if(restaurantDataPromise)return restaurantDataPromise;restaurantDataTimeoutError=null;restaurantDataPromise=(async()=>{const loaded=await Promise.all([loadRestaurantSeeds(),loadRestaurantResearch()]);restaurantFallbackEntries=loaded[0];const livePromise=trpcQuery('restaurants.list',{}).catch(error=>(console.warn('Live restaurant API unavailable',error),[]));const live=await Promise.race([livePromise,new Promise(resolve=>setTimeout(()=>resolve([]),1800))]);restaurants=Array.isArray(live)&&live.length?mergeLiveRestaurants(live,restaurantFallbackEntries):fallbackRestaurants(restaurantFallbackEntries);if(!live.length)livePromise.then(result=>{if(Array.isArray(result)&&result.length){restaurants=mergeLiveRestaurants(result,restaurantFallbackEntries);deliveryContextPromise=null;renderRestaurantSurfaces();hydrateDeliveryContext().then(renderRestaurantSurfaces)}});return restaurants})();return restaurantDataPromise}
function safeMediaUrl(value){if(!value)return'';try{const url=new URL(String(value),location.origin);return url.protocol==='https:'||url.origin===location.origin?url.href:''}catch{return''}}
const RESTAURANT_CARD_ILLUSTRATIONS=Object.freeze({'arghawan-restaurant':'/assets/restaurant-card-illustrations/arghawan-restaurant.webp','char-fasl-food-complex':'/assets/restaurant-card-illustrations/char-fasl-food-complex.webp','char-fasl-restaurant':'/assets/restaurant-card-illustrations/char-fasl-restaurant.webp','hazar-dastan-cafe':'/assets/restaurant-card-illustrations/hazar-dastan-cafe.webp','istanbul-doner-pizza':'/assets/restaurant-card-illustrations/istanbul-doner-pizza.webp','isteqlal-restaurant':'/assets/restaurant-card-illustrations/isteqlal-restaurant.webp','jaspin-burger-pizza':'/assets/restaurant-card-illustrations/jaspin-burger-pizza.webp','mahtab-restaurant':'/assets/restaurant-card-illustrations/mahtab-restaurant.webp','maza-biryani-herat':'/assets/restaurant-card-illustrations/maza-biryani-herat.webp','a0af9735-5ea0-4dde-aa44-0c5fbb208c2b':'/assets/restaurant-card-illustrations/navid-restaurant.webp','9b3eed54-f239-4d6c-9cc9-9bf10bee3413':'/assets/restaurant-card-illustrations/padehda-restaurant.webp','d3008f38-f9a4-4b1c-b8d5-e39be529fb5f':'/assets/restaurant-card-illustrations/sar-ashpaz.webp','dee417e2-7c95-4b4a-8683-0034cec2dccc':'/assets/restaurant-card-illustrations/shabha-ye-tehran-restaurant.webp','f0c6fbb1-7e3c-4989-b745-feefa717cc2b':'/assets/restaurant-card-illustrations/uranus-restaurant.webp','mr-burger-herat':'/assets/restaurant-card-illustrations/mr-burger-herat.webp','new-mahtab-shinwari':'/assets/restaurant-card-illustrations/new-mahtab-shinwari.webp','5df516b2-52d2-4c81-b90e-d7e55a034344':'/assets/restaurant-card-illustrations/arghawan-restaurant.webp','d490f576-1690-42c9-a548-c58831a07b9c':'/assets/restaurant-card-illustrations/char-fasl-restaurant.webp','5062b505-812d-48be-8079-712fd67a5361':'/assets/restaurant-card-illustrations/hazar-dastan-cafe.webp','3468d9fe-52be-41a5-9a24-8b0279cb4ff8':'/assets/restaurant-card-illustrations/istanbul-doner-pizza.webp','4539c17d-8118-4e62-a112-05d57e2ec330':'/assets/restaurant-card-illustrations/isteqlal-restaurant.webp','e388bc40-04b3-4da7-8d20-35559f65d923':'/assets/restaurant-card-illustrations/mahtab-restaurant.webp','fe1d445c-0f51-4236-93f5-d552a94badcf':'/assets/restaurant-card-illustrations/new-mahtab-shinwari.webp'});
function restaurantIllustrationSrc(r){return RESTAURANT_CARD_ILLUSTRATIONS[String(r?.id||'')]||''}
const RENDER_HOSTED_RESTAURANT_LOGOS=Object.freeze({
 '1327d332-053d-4702-a5d7-05abd85fa73c':['74cd3e3f-8ae9-4aa9-bffd-ad8e655e0914.jpg','/assets/restaurant-logos/qoqnoos-restaurant.jpg'],
 'e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2':['6dbf0b35-f919-4cd8-abed-43e0221e2fd0.jpg','/assets/restaurant-logos/food-box-restaurant.jpg'],
 'd273c5f8-d994-4f29-8f1b-fd36851d42d1':['a77fec30-12f1-4eff-82e3-5c4283e73d87.webp','/assets/restaurant-logos/mawlana-restaurant.jpg'],
 '8213b74f-3680-44c8-871a-783302bffbf5':['811077e4-815e-4b63-a570-ae02a0500300.jpg','/assets/restaurant-logos/parmis-restaurant.jpg'],
 'e388bc40-04b3-4da7-8d20-35559f65d923':['56a488bc-532d-4eb3-826c-1ddce11d3682.jpg','/assets/restaurant-logos/mahtab-restaurant.jpg']
});
function renderHostedRestaurantLogo(r){const hosted=RENDER_HOSTED_RESTAURANT_LOGOS[String(r?.id||'')];if(!hosted)return'';try{const u=new URL(String(r?.logo_url||''));return u.hostname==='firebasestorage.googleapis.com'&&decodeURIComponent(u.pathname).endsWith('/restaurant_logo/'+hosted[0])?hosted[1]:''}catch{return''}}
function renderHostedRestaurantLogo(r){const hosted=RENDER_HOSTED_RESTAURANT_LOGOS[String(r?.id||'')];if(!hosted)return'';try{const u=new URL(String(r?.logo_url||''));return u.hostname==='firebasestorage.googleapis.com'&&decodeURIComponent(u.pathname).endsWith('/restaurant_logo/'+hosted[0])?hosted[1]:''}catch{return''}}
const RENDER_HOSTED_RESTAURANT_COVERS=Object.freeze({
 'd273c5f8-d994-4f29-8f1b-fd36851d42d1':['1368888688737337.jpg','/assets/restaurant-covers/mawlana-restaurant-cover.webp'],
 '8213b74f-3680-44c8-871a-783302bffbf5':['02841c8e-67cf-4f50-9e82-a73b77b30011.webp','/assets/restaurant-covers/parmis-restaurant-cover.webp']
});
function renderHostedRestaurantCover(r){const hosted=RENDER_HOSTED_RESTAURANT_COVERS[String(r?.id||'')];if(!hosted)return'';try{const u=new URL(String(r?.cover_image_url||''),location.origin);return decodeURIComponent(u.pathname).endsWith(hosted[0])?hosted[1]:''}catch{return''}}
function isDeadFirebaseMediaUrl(value){try{return new URL(String(value||'')).hostname==='firebasestorage.googleapis.com'}catch{return false}}
function mediaCandidates(r){const gallery=Array.isArray(r?.gallery_images)?r.gallery_images:[];const hostedCover=renderHostedRestaurantCover(r),hostedLogo=renderHostedRestaurantLogo(r);const cover=hostedCover||(isDeadFirebaseMediaUrl(r?.cover_image_url)?'':r?.cover_image_url);const logo=hostedLogo||(isDeadFirebaseMediaUrl(r?.logo_url)?'':r?.logo_url);return[cover,...gallery.filter(u=>!isDeadFirebaseMediaUrl(u)),logo,restaurantIllustrationSrc(r)].map(safeMediaUrl).filter((value,index,list)=>value&&list.indexOf(value)===index)}
function imageFor(r){return mediaCandidates(r)[0]||''}function usesIllustrativeImage(r){return Boolean(restaurantIllustrationSrc(r))}
function renditionSrcset(src){if(!src||!src.endsWith('.webp'))return'';const u=new URL(src,location.origin);if(!u.pathname.startsWith('/assets/restaurant-card-illustrations/'))return'';return`${src.replace(/\.webp$/,'-768.webp')} 768w, ${src} 1600w`}
function resilientImageMarkup(values,alt,attributes='loading="lazy" decoding="async" referrerpolicy="no-referrer"'){const sources=(Array.isArray(values)?values:[values]).map(safeMediaUrl).filter((value,index,list)=>value&&!isDeadFirebaseMediaUrl(value)&&list.indexOf(value)===index);if(!sources.length)return'';const srcset=renditionSrcset(sources[0]);return`<img src="${esc(sources[0])}"${srcset?` srcset="${esc(srcset)}" sizes="(max-width:640px) 100vw, 50vw"`:''} alt="${esc(alt)}" ${attributes} data-media-fallbacks="${esc(JSON.stringify(sources.slice(1)))}">`}
function resilientRestaurantImageMarkup(values,alt,attributes='loading="lazy" decoding="async" referrerpolicy="no-referrer"',illustrationSrc=''){const markup=resilientImageMarkup(values,alt,`${attributes} data-restaurant-photo="true"`);return illustrationSrc?markup.replace('<img ',`<img data-restaurant-illustration-src="${esc(safeMediaUrl(illustrationSrc))}" `):markup}
function restaurantPhotoIsHd(image){const width=Number(image.naturalWidth||0),height=Number(image.naturalHeight||0),minWidth=Number(image.dataset.mediaMinWidth||1280),minHeight=Number(image.dataset.mediaMinHeight||720);return(width>=minWidth&&height>=minHeight)||(width>=minHeight&&height>=minWidth)}
function nextMediaCandidate(image){let fallbacks=[];try{fallbacks=JSON.parse(image.dataset.mediaFallbacks||'[]')}catch{}const next=fallbacks.shift();if(next){image.dataset.mediaFallbacks=JSON.stringify(fallbacks);image.removeAttribute('srcset');image.src=next;return true}image.hidden=true;const fallback=image.nextElementSibling;if(fallback?.classList.contains('media-fallback'))fallback.hidden=false;return false}
function handleMediaLoad(event){const image=event.target;if(!(image instanceof HTMLImageElement)||!(image.dataset.restaurantPhoto==='true'||image.dataset.menuPhoto==='true'))return;image.dataset.aeHdVerified='true';image.style?.removeProperty?.('visibility')}
function handleMediaError(event){const image=event.target;if(!(image instanceof HTMLImageElement)||!image.hasAttribute('data-media-fallbacks'))return;nextMediaCandidate(image)}
document.addEventListener('load',handleMediaLoad,true);document.addEventListener('error',handleMediaError,true)
function isFav(id){return favorites.includes(id)}function toggleFav(id,e){e?.preventDefault();e?.stopPropagation();favorites=isFav(id)?favorites.filter(x=>x!==id):[...favorites,id];localStorage.setItem('ae_favorites',JSON.stringify(favorites));renderRestaurantSurfaces()}
function trustedRating(r){const count=Number(r?.total_reviews||0),rating=Number(r?.rating||0);return count>0&&rating>0?{rating,count}:null}function isDirectoryListing(r){return r?.listing_mode==='directory'}function isOrderableRestaurant(r){return isCustomerVisibleRestaurant(r)&&r?.status==='active'&&!isDirectoryListing(r)&&!r?.menu_preview_only&&!isProvisionalListing(r)}function modeEligible(r){return isDirectoryListing(r)||(mode==='pickup'?r.has_takeaway!==false:r.has_delivery!==false)}
function recommendationTier(r){if(isOrderableRestaurant(r))return 0;if(isCustomerVisibleRestaurant(r)&&r?.status==='active'&&!isDirectoryListing(r))return 1;return 2}
function compareRecommended(x,y){const tier=recommendationTier(x)-recommendationTier(y);if(tier)return tier;const open=Number(Boolean(y?.is_open??y?.status==='active'))-Number(Boolean(x?.is_open??x?.status==='active'));if(open)return open;const verified=Number(isConfirmedPartner(y))-Number(isConfirmedPartner(x));if(verified)return verified;const media=Number(Boolean(imageFor(y)))-Number(Boolean(imageFor(x)));if(media)return media;const rating=(trustedRating(y)?.rating||0)-(trustedRating(x)?.rating||0);if(rating)return rating;return String(x?.name||'').localeCompare(String(y?.name||''),'en')}
function restaurantMedia(r){const name=displayName(r),illustration=restaurantIllustrationSrc(r),image=resilientRestaurantImageMarkup(mediaCandidates(r),name,undefined,illustration),placeholder=`<div class="restaurant-photo-placeholder media-fallback" aria-label="${esc(t('photoPending'))}"${image?' hidden':''}><span aria-hidden="true">🍽️</span><b>${esc(t('photoPending'))}</b></div>`;return`${image}${placeholder}`}
function restaurantProfileCover(surface,hasPhoto) {
  return `<div class="ae-restaurant-profile-cover ae-restaurant-profile-cover--${surface} media-fallback"${hasPhoto?' hidden':''}><svg class="ae-restaurant-profile-art" viewBox="0 0 1120 630" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2.5" opacity=".55"><path d="M0 38 38 0l38 38-38 38L0 38Zm1044 0 38-38 38 38-38 38-38-38ZM0 592l38-38 38 38-38 38L0 592Zm1044 0 38-38 38 38-38 38-38-38Z"/><path d="M0 125h34l26-26 26 26h32m972 0h-34l-26-26-26 26h-32M0 505h34l26 26 26-26h32m972 0h-34l-26 26-26-26h-32"/><path d="M80 315v-78c0-91 74-165 165-165h630c91 0 165 74 165 165v78M105 315v-77c0-77 63-140 140-140h630c77 0 140 63 140 140v77" stroke-width="5"/><path d="M150 221c25-67 85-112 154-112m512 0c69 0 129 45 154 112M150 240c23-44 60-74 104-88m612 0c44 14 81 44 104 88" stroke-width="3"/><path d="M560 56 575 75 597 77 582 94 586 116 560 104 534 116 538 94 523 77 545 75 560 56Z" stroke-width="3"/><path d="M203 154c22 14 34 36 33 60-22-1-42-14-54-34m735-26c-22 14-34 36-33 60 22-1 42-14 54-34M270 120c-8 19-23 31-44 35m668-35c8 19 23 31 44 35" stroke-width="3"/></g><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="560" cy="226" r="94" stroke-width="6"/><circle cx="560" cy="226" r="76" stroke-width="2.5"/><path d="M501 215h23l12-15h48l12 15h23a12 12 0 0 1 12 12v39a12 12 0 0 1-12 12h-118a12 12 0 0 1-12-12v-39a12 12 0 0 1 12-12Z" stroke-width="6"/><circle cx="560" cy="246" r="24" stroke-width="5"/><path d="M413 180v94m-16-94v34m16-34v34m16-34v34m-32 0h32m-16 0v60m293-94c-17 13-23 32-23 52v42m0-42h28m-28 0c13-12 18-28 18-48v-21" stroke-width="6"/><path d="M476 320c35 27 133 27 168 0m-157 18c34 27 112 31 146 4" stroke-width="8"/><path d="M449 310c-10-27-10-58 0-83m222 83c10-27 10-58 0-83" stroke-width="3" opacity=".75"/></g></svg><div class="ae-restaurant-profile-copy"><span class="ae-restaurant-profile-brand" lang="en" dir="ltr">Afghan Eats</span></div></div>`;
}
function browseRestaurantMedia(r){const illustration=restaurantIllustrationSrc(r),image=resilientRestaurantImageMarkup(mediaCandidates(r),displayName(r),undefined,illustration);return `${image}${restaurantProfileCover('card',Boolean(image))}`}


function restaurantCard(r){const id=String(r?.id||''),routeId=restaurantRouteId(r),directory=isDirectoryListing(r),provisional=isProvisionalListing(r),preview=Boolean(provisional||(r?.menu_preview_only&&!isConfirmedPartner(r))),review=directory||preview||!orderingAvailable()?null:trustedRating(r),quote=r._deliveryQuote,favorite=isFav(id),favoriteLabel=favorite?(lang==='fa'?'حذف از علاقه‌مندی‌ها':'Remove favorite'):(lang==='fa'?'ذخیره در علاقه‌مندی‌ها':'Save favorite'),tagline=cuisineText(r),areaLine=r.district?areaText(r.district):'',eta=quote?.etaMin,fee=quote?.deliveryFee,orderable=!directory&&!preview&&orderingAvailable()&&isOrderableRestaurant(r),meta=orderable?(mode==='pickup'?esc(t('pickupOnly')):`${eta!=null?`🕒 ${esc(eta)}${quote?.etaMax!=null?`–${esc(quote.etaMax)}`:''} ${esc(t('min'))}`:''}${eta!=null&&fee!=null?' · ':''}${fee!=null?`🛵 ${esc(Number(fee)===0?t('free'):money(fee))}`:''}`):'' ,badge=preview||directory?'':isConfirmedPartner(r)||isMenuPendingRestaurant(r)?listingLabel(r):'';return`<article class="restaurant-card browse-restaurant-card ${directory?'directory-card':preview?'preview-card':''}${provisional?' provisional-card':''}"${provisional?' data-provisional="true"':''}><a class="restaurant-card-link" href="/restaurant.html?id=${encodeURIComponent(routeId)}"><div class="restaurant-image">${browseRestaurantMedia(r)}${badge?`<span class="status-pill ${directory?'directory':preview?'preview':''}">${esc(badge)}</span>`:''}</div><div class="restaurant-body"><div class="title-row"><h3>${esc(displayName(r))}</h3>${review?`<span class="rating">★ ${review.rating.toFixed(1)}</span>`:''}</div>${cardMenuProvenance(r)}<div class="tagline">${esc(tagline)}</div>${areaLine?`<div class="ae-card-area">${esc(areaLine)}</div>`:''}<div class="browse-card-meta">${meta}</div><span class="ae-view-menu">${lang==='fa'?'دیدن منو':'View menu'}</span></div></a><button class="fav ${favorite?'on':''}" type="button" data-favorite-id="${esc(id)}" onclick="toggleFav(this.dataset.favoriteId,event)" aria-label="${esc(favoriteLabel)}">${favorite?'♥':'♡'}</button></article>`}
function featuredRestaurantCard(restaurant) {
  const card = restaurantCard(restaurant);
  if (!card || restaurant._browse_menu_preview || isProvisionalListing(restaurant)) return card;
  const items = (restaurant._items || []).filter(item => item && item.is_available !== false &&
    !item.archived_at && !item.is_archived && item.status !== 'archived' && (item.name || item.name_dari));
  const sample = items.find(item => item.is_signature || item.is_popular) || items[0];
  if (!sample) return card;
  const name = lang === 'fa' ? sample.name_dari || sample.name : sample.name || sample.name_dari;
  const price = Number(sample.price);
  const confirmed = sample.price_verified === true || sample.price_status === 'confirmed';
  const priceLabel = confirmed && Number.isFinite(price) && price > 0 ? (lang === 'fa' ? ` · ${price.toLocaleString('fa-AF')} افغانی` : ` · AFN ${esc(price)}`) : '';
  return card.replace('<span class="ae-view-menu">', () => `<p class="ae-featured-menu-item" dir="auto">${esc(name)}${priceLabel}</p><span class="ae-view-menu">`);
}
function renderCards(sel,list){const e=$(sel);if(e){if(list.length){e.innerHTML=list.map(sel==='#homeRestaurants'?featuredRestaurantCard:restaurantCard).join('')}else if(sel==='#restaurantGrid'){e.innerHTML=`<div class="ae-empty-state" role="status" style="grid-column:1/-1;text-align:center;padding:36px 16px"><h3><span class="en-copy">No matching restaurants</span><span class="fa-copy">رستورانتی پیدا نشد</span></h3><p><span class="en-copy">Try another area, dish or filter — or show all Herat restaurants.</span><span class="fa-copy">منطقه، غذا یا فیلتر دیگری را امتحان کنید یا همهٔ رستورانت‌های هرات را ببینید.</span></p><a class="btn btn-primary" href="/restaurants" data-show-all-herat onclick="try{localStorage.removeItem('ae_browse_area')}catch(_){}"><span class="en-copy">Show all Herat restaurants</span><span class="fa-copy">دیدن همهٔ رستورانت‌های هرات</span></a></div>`}else{e.innerHTML=`<div style="grid-column:1/-1;text-align:center;padding:50px;color:#777">${lang==='fa'?'در حال حاضر رستورانتی موجود نیست.':'No restaurants available yet.'}</div>`}e.removeAttribute('aria-busy')}}
function listFilters(){const areaBrowse=typeof window.aeBrowseAreaSelected==='function'&&Boolean(window.aeBrowseAreaSelected());let a=restaurants.filter(isCustomerVisibleRestaurant).filter(r=>areaBrowse||modeEligible(r)).filter(r=>areaBrowse||isDirectoryListing(r)||!r._deliveryUnavailable);if(typeof window.aeBrowseAreaFilter==='function')a=window.aeBrowseAreaFilter(a);const params=new URLSearchParams(location.search),q=aeNormalizeFoodSearch($('#search')?.value??params.get('q')),c=params.get('c'),foodQ=aePublishedFoodKey(q),foodC=aePublishedFoodKey(c);if(foodC)a=a.filter(r=>aePublishedFoodMatch(r,foodC));else if(c&&aeNormalizeFoodSearch(c)!==aeNormalizeFoodSearch(window.AE_DISH_CATEGORY))a=a.filter(r=>(r.category_primary||'').toLowerCase().includes(c.toLowerCase())||(r.cuisine_tags||[]).some(x=>x.toLowerCase().includes(c.toLowerCase())));if(window.AE_DISH_CATEGORY&&typeof aeMatchesCulturalCategory==='function')a=a.filter(r=>aeMatchesCulturalCategory(r,window.AE_DISH_CATEGORY));if(foodQ)a=a.filter(r=>aePublishedFoodMatch(r,foodQ));else if(q){const ids=typeof aeCatalogRestaurantIdsForQuery==='function'?aeCatalogRestaurantIdsForQuery(q):new Set();a=a.filter(r=>ids.has(r.id)||aeNormalizeFoodSearch(`${r.name} ${r.name_dari||''} ${r.address||''} ${r.address_dari||''} ${r.district||''} ${r.neighborhood||''} ${r.category_primary||''} ${(r.cuisine_tags||[]).join(' ')}`).includes(q));}$$('.chip.active').forEach(x=>{if(x.dataset.filter==='open')a=a.filter(r=>!isDirectoryListing(r)&&(r.is_open??r.status==='active'));if(x.dataset.filter==='favorites')a=a.filter(r=>isFav(r.id));if(x.dataset.filter==='rating')a=a.filter(r=>(trustedRating(r)?.rating||0)>=4);if(x.dataset.filter==='verified')a=a.filter(r=>isConfirmedPartner(r));if(x.dataset.filter==='delivery')a=a.filter(r=>!isDirectoryListing(r)&&r.has_delivery!==false);if(x.dataset.filter==='free')a=a.filter(r=>!isDirectoryListing(r)&&(r._deliveryQuote?.deliveryFee??r.delivery_fee_min)!=null&&Number(r._deliveryQuote?.deliveryFee??r.delivery_fee_min)===0)});const s=$('#sort')?.value,quoteForSort=r=>r?._deliveryQuote&&r._deliveryQuote.source!=='pickup'&&r._deliveryQuote.fulfillment!=='pickup'?r._deliveryQuote:null,knownSort=(valueFor,descending=false)=>a.sort((x,y)=>{const xv=valueFor(x),yv=valueFor(y),xk=xv!=null&&xv!==''&&Number.isFinite(Number(xv)),yk=yv!=null&&yv!==''&&Number.isFinite(Number(yv));if(!xk&&!yk)return compareRecommended(x,y);if(!xk)return 1;if(!yk)return -1;return(descending?-1:1)*(Number(xv)-Number(yv))||compareRecommended(x,y)});if(!s||s==='recommended')a.sort(compareRecommended);if(s==='rating')a.sort((x,y)=>{const xr=trustedRating(x),yr=trustedRating(y);return(Number(yr?.count||0)-Number(xr?.count||0))||(Number(yr?.rating||0)-Number(xr?.rating||0))||compareRecommended(x,y)});if(s==='distance'&&typeof window.aeNearbyDistance==='function')knownSort(window.aeNearbyDistance);if(s==='fastest')knownSort(r=>quoteForSort(r)?.etaMin);if(s==='min-order')knownSort(r=>quoteForSort(r)?.minimumOrder);if(s==='fee')knownSort(r=>quoteForSort(r)?.deliveryFee);return a}
function directoryGridMarkup(list){if(!list.length)return'';return `<section class="directory-results"><div class="directory-results-head"><h2>${esc(t('directoryHeading'))}</h2><p>${esc(t('directoryIntro'))}</p></div><div class="restaurant-grid">${list.map(restaurantCard).join('')}</div></section>`}
function renderDeliveryEmpty(grid,directory=[]){grid.innerHTML=`<div class="delivery-inline-notice"><span aria-hidden="true">📍</span><span>${esc(lang==='fa'?'ارسال به این آدرس هنوز فعال نیست.':'Delivery is not active at this address yet.')}</span><button class="delivery-change-link" type="button" onclick="localStorage.removeItem('ae_address');clearQuoteCache();location.reload()">${esc(lang==='fa'?'تغییر آدرس':'Change address')}</button></div>${directoryGridMarkup(directory)}`;grid.removeAttribute('aria-busy')}
function renderRestaurantList(){const grid=$('#restaurantGrid');if(!grid)return;const areaBrowse=typeof window.aeBrowseAreaSelected==='function'&&Boolean(window.aeBrowseAreaSelected());const p=new URLSearchParams(location.search),searching=Boolean($('#search')?.value||p.get('q')||p.get('c')||window.AE_DISH_CATEGORY),list=listFilters(),directory=list.filter(isDirectoryListing),orderable=list.filter(isOrderableRestaurant),discoveryCount=list.length-orderable.length,count=$('#resultCount');if(count)count.textContent=`${list.length} ${lang==='fa'?'فهرست':'listings'}`;const address=localStorage.getItem('ae_address')?.trim(),hasOrderableRestaurant=restaurants.some(r=>isOrderableRestaurant(r)&&modeEligible(r));if(!searching&&!areaBrowse&&mode==='delivery'&&address&&!orderable.length&&hasOrderableRestaurant){renderDeliveryEmpty(grid,directory);return}if(list.length){renderCards('#restaurantGrid',list);return}if(!searching&&!areaBrowse&&mode==='delivery'&&address&&hasOrderableRestaurant){renderDeliveryEmpty(grid);return}renderCards('#restaurantGrid',list)}function toggleFilter(e){e.classList.toggle('active');renderRestaurantList()}function clearFilters(){$$('.chip').forEach(x=>x.classList.remove('active'));if($('#search'))$('#search').value='';if($('#sort'))$('#sort').value='recommended';renderRestaurantList()}
// Sourced preview/directory items are snapshots only; prefer the current API catalog for every restaurant detail page.
async function getMenu(r){const fallback={items:r?._items||[],categories:r?._categories||[]};try{const live=await trpcQuery('restaurants.getMenu',{restaurantId:r.id});if(Array.isArray(live?.items)&&live.items.length)return live;return fallback}catch(error){if(error?.name==='TimeoutError')throw error;console.warn('[Afghan Eats] Live menu request failed; using fallback menu.',r?.id,error?.message||error);return fallback}}
function esc(v){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
function setMeta(selector,attr,value){let el=document.head.querySelector(selector);if(!el){el=document.createElement('meta');if(selector.includes('property='))el.setAttribute('property',selector.match(/property="([^"]+)/)?.[1]||'');else el.setAttribute('name',selector.match(/name="([^"]+)/)?.[1]||'');document.head.appendChild(el)}el.setAttribute(attr,value)}
function updateRestaurantSeo(r){const name=displayName(r),directory=isDirectoryListing(r),preview=Boolean(isProvisionalListing(r)||r?.menu_preview_only),browseOnly=!orderingAvailable()||directory||preview,desc=displayDesc(r)||`${name} ${lang==='fa'?'در فهرست رستورانت‌های هرات':'in the Afghan Eats Herat restaurant directory'}`,url=`https://afghaneats.net/restaurant?id=${encodeURIComponent(restaurantRouteId(r))}`;document.title=directory?(lang==='fa'?`${name} | آدرس و تماس | Afghan Eats`:`${name} address & contact | Afghan Eats`):(preview||browseOnly)?(lang==='fa'?`${name} | پیش‌نمایش منو | Afghan Eats`:`${name} menu preview | Afghan Eats`):(lang==='fa'?`${name} | منو و سفارش | Afghan Eats`:`${name} menu & ordering | Afghan Eats`);setMeta('meta[name="description"]','content',desc.slice(0,160));setMeta('meta[property="og:title"]','content',document.title);setMeta('meta[property="og:description"]','content',desc.slice(0,200));setMeta('meta[property="og:url"]','content',url);let canonical=document.head.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical)}canonical.href=url;document.getElementById('restaurantStructuredData')?.remove();const data={'@context':'https://schema.org','@type':'Restaurant',name:r.name,url,address:{'@type':'PostalAddress',streetAddress:r.address||undefined,addressLocality:'Herat',addressCountry:'AF'},servesCuisine:r.cuisine_tags||[],telephone:r.phone||undefined};if(!directory)data.hasMenu=url;const review=directory||preview||browseOnly?null:trustedRating(r);if(review)data.aggregateRating={'@type':'AggregateRating',ratingValue:review.rating,reviewCount:review.count};const script=document.createElement('script');script.type='application/ld+json';script.id='restaurantStructuredData';script.textContent=JSON.stringify(data);document.head.appendChild(script)}
function safePublicUrl(value){if(!value)return'';try{const url=new URL(String(value));return url.protocol==='https:'?url.href:''}catch{return''}}
function phoneHref(value){const cleaned=String(value||'').replace(/[^+\d]/g,'');return cleaned?`tel:${cleaned}`:''}
function selectMenuCategory(button,targetId,browserId){const browser=document.getElementById(browserId);if(!browser)return;browser.querySelectorAll('.menu-category-option').forEach(x=>{const active=x===button;x.classList.toggle('active',active);x.setAttribute('aria-selected',active?'true':'false');x.tabIndex=active?0:-1});browser.querySelectorAll('.menu-category-panel').forEach(panel=>{const active=panel.id===targetId;panel.hidden=!active;panel.classList.toggle('active',active)});const title=browser.querySelector('.menu-current-category');if(title)title.textContent=button.dataset.label||button.textContent.trim()}
function menuMoney(n){return lang==='fa'?`${Number(n||0).toLocaleString('fa-AF',{maximumFractionDigits:2})} افغانی`:money(n)}
function publicMenuPrice(it){const preview=typeof window!=='undefined'&&window.AEBasketPreview?.priceLabel(it);if(preview)return preview;const sizes=(Array.isArray(it?.price_sizes)?it.price_sizes:[]).map(Number).filter(value=>value>0),price=Number(it?.price||0),values=sizes.length?sizes:(price>0?[price]:[]);return values.length?values.map(menuMoney).join(' / '):t('pricePending')}
function itemPriceConfirmed(it){return it?.price_verified===true||it?.price_status==='confirmed'||it?.price_confirmed===true}
function restaurantConfirmsItem(it,r){return it?.restaurant_confirmed===true||it?.owner_confirmed===true||it?.confirmed_by_restaurant===true||it?.details_confirmed===true||it?.price_status==='confirmed'||it?.price_verified===true||isConfirmedPartner(r)}
function formatCheckedDate(value){if(!value)return'';const d=new Date(value);if(Number.isNaN(d.getTime()))return String(value);return d.toLocaleDateString(lang==='fa'?'fa-AF':'en-US',{year:'numeric',month:'short',day:'numeric'})}
function checkedDateFor(it,r){return formatCheckedDate(it?.price_checked_at||it?.price_confirmed_at||r?.public_menu_checked_at||r?.source_checked_at||r?.menu_checked_at||'')}
function priceConfirmationMarkup(){return ''}
function pricePolicyMarkup(){return ''}
function bilingualValue(en,fa){const parts=[];if(en)parts.push(`<span lang="en" dir="ltr">${esc(en)}</span>`);if(fa)parts.push(`<span lang="fa" dir="rtl">${esc(fa)}</span>`);return parts.join(' · ')}
const PRICE_PENDING_FIELD_VISIT_EN='Price to be confirmed via field visit.';function displayItemDescription(it){const dari=it?.description_dari||'',english=it?.description||'';if(lang!=='fa')return english;if(dari)return dari;if(english.trim()===PRICE_PENDING_FIELD_VISIT_EN)return 'قیمت پس از بررسی حضوری تأیید می‌شود.';return english}function displayItemDescriptionIsTranslatedFallback(it){return lang==='fa'&&!it?.description_dari&&String(it?.description||'').trim()===PRICE_PENDING_FIELD_VISIT_EN}function dishConfirmedDetailsMarkup(it,r,skipDescription=false){if(!restaurantConfirmsItem(it,r))return '';const rows=[];const descEn=it.description||'',descFa=it.description_dari||(displayItemDescriptionIsTranslatedFallback(it)?'قیمت پس از بررسی حضوری تأیید می‌شود.':'');if(!skipDescription&&(descEn||descFa))rows.push([t('confirmedDetails'),bilingualValue(descEn,descFa)]);const portions=it.portion_sizes||it.portion||it.serves||it.serving_size;if(portions){const value=Array.isArray(portions)?portions.join(' · '):(typeof portions==='object'?Object.entries(portions).map(([k,v])=>`${k}: ${v}`).join(' · '):String(portions));rows.push([t('portion'),esc(value)])}const sidesEn=it.included_sides||'',sidesFa=it.included_sides_dari||'';if(sidesEn||sidesFa)rows.push([t('includedSides'),bilingualValue(sidesEn,sidesFa)]);const ingEn=it.ingredients||'',ingFa=it.ingredients_dari||'';if(ingEn||ingFa)rows.push([t('ingredients'),bilingualValue(ingEn,ingFa)]);const allEn=it.allergens||it.allergy_notes||'',allFa=it.allergens_dari||it.allergy_notes_dari||'';if(allEn||allFa)rows.push([t('allergens'),bilingualValue(allEn,allFa)]);if(!rows.length)return '';return `<dl class="dish-confirmed-details">${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>`}
const CATEGORY_FA={'Kebabs':'کباب‌ها','Kebab':'کباب','Chalo':'چلو','Trays':'سینی‌ها','Tray':'سینی','Rice':'برنج','Kateh Specials':'کته‌های مخصوص','Platters':'بشقاب‌های مخصوص','Qori Platters':'بشقاب‌های قوری','Pizzas':'پیتزاها','Pizza':'پیتزا','Sandwiches':'ساندویچ‌ها','Sandwich':'ساندویچ','Special Dishes':'غذاهای مخصوص','KFC':'مرغ سوخاری','Pasta & Salads':'پاستا و سالاد','Pasta':'پاستا','Salads':'سالادها','Darbar Specials':'مخصوص‌های دربار','Burgers':'برگرها','Burger':'برگر','Desserts':'دسرها','Dessert':'دسر','Drinks':'نوشیدنی‌ها','Beverages':'نوشیدنی‌ها','Breakfast':'صبحانه','Soups':'سوپ‌ها','Soup':'سوپ','Main Dishes':'غذاهای اصلی','Main':'غذای اصلی','Appetizers':'پیش‌غذاها','Starters':'پیش‌غذاها','Sides':'مخلفات','Tea':'چای','Coffee':'قهوه','Juice':'آبمیوه','Fast Food':'فست‌فود','Chicken':'مرغ','Fish':'ماهی','Meat':'گوشت','Lamb':'گوسفند','Vegetarian':'گیاهی','Seafood':'غذای دریایی','Grill':'گریل','Charcoal':'زغال','Tandoori':'تندوری','Curry':'کاری','Stew':'قورمه','Biryani':'بریانی','Palaw':'پلو','Qabuli':'قابلی','Mantu':'مانتی','Ashak':'آشک','Sweets':'شیرینی‌ها','Ice Cream':'بستنی','Cakes':'کیک‌ها','Cake':'کیک','Salad':'سالاد','Fries':'چپس','Shawarma':'شاورما','Wraps':'رول‌ها','Rolls':'رول‌ها','Hot Dogs':'هات‌داگ','Family':'خانوادگی','Sharing':'اشتراکی','Kids':'کودکان','Specials':'مخصوص‌ها','Chef Special':'مخصوص سرآشپز','House Special':'مخصوص خانه','Recommended':'پیشنهادی','Popular':'محبوب','New':'جدید','All':'همه','Menu':'منو','Others':'سایر','Misc':'سایر'};
function categoryDisplayName(c){const raw=String(c?.name||''),parts=raw.split('|').map(x=>x.trim()).filter(Boolean),enName=parts.length>1?parts[0]:raw,faPart=parts.length>1?parts[parts.length-1]:'';if(lang!=='fa')return enName;if(c?.name_dari)return c.name_dari;if(faPart)return faPart;return CATEGORY_FA[enName]||enName}
function browseAddReason(r){return !orderingAvailable()?(typeof AEPLATFORM!=='undefined'&&AEPLATFORM.status?.orderingEnabled===false?'paused':'unavailable'):isProvisionalListing(r)?'provisional':'menu_only'}
function browseAddButton(it,r,name){const preview=typeof window!=='undefined'&&window.AEBasketPreview?.button(it,r,name);if(preview)return preview;const fa=lang==='fa';const provisional=isProvisionalListing(r);const reason=browseAddReason(r),reasonLabel=reason==='provisional'?t('provisionalBadge'):reason==='paused'?(fa?'سفارش موقتاً متوقف است':'Ordering is temporarily paused'):reason==='unavailable'?(fa?'وضعیت سفارش تأیید نشد':'Ordering availability unconfirmed'):(fa?'این منو فقط برای مشاهده است':'This menu is for browsing only');const title=fa?`افزودن ${name} — ${reasonLabel}`:`Add ${name} — ${reasonLabel}`;return `<button type="button" class="add-btn browse-add-btn" aria-label="${esc(title)}" aria-disabled="true" data-browse-add${provisional?' data-provisional="true"':reason==='paused'?' data-ordering-paused="true"':''} title="${esc(title)}" onclick="showBrowseAddNotice(event,'${reason}')">+</button>`}
function showBrowseAddNotice(event,reason){event?.preventDefault?.();event?.stopPropagation?.();const fa=lang==='fa';let note=document.getElementById('aeBrowseAddNotice');if(!note){note=document.createElement('div');note.id='aeBrowseAddNotice';note.className='ae-browse-add-notice';note.setAttribute('role','status');note.setAttribute('aria-live','polite');document.body.appendChild(note)}note.textContent=reason==='provisional'?t('provisionalBadge'):reason==='unavailable'?(fa?'وضعیت ثبت سفارش تأیید نشد. می‌توانید منو را ببینید.':'Ordering availability could not be confirmed. You can still browse menus.'):reason==='menu_only'?(fa?'این رستورانت هنوز سفارش آنلاین نمی‌پذیرد.':'This restaurant does not accept online orders yet.'):(fa?'سفارش از طریق افغان ایتس موقتاً متوقف است. این منو فقط برای مشاهده است.':'Ordering on Afghan Eats is temporarily paused. This menu is for browsing only.');note.classList.add('show');clearTimeout(note._aeTimer);note._aeTimer=setTimeout(()=>note.classList.remove('show'),3400)}
function publicMenuItemMarkup(it,r){const hasDari=Boolean(it.name_dari),name=lang==='fa'&&hasDari?it.name_dari:it.name,desc=displayItemDescription(it),confirmed=restaurantConfirmsItem(it,r),showDesc=Boolean(desc)&&!confirmed,nameAttrs=lang==='fa'&&!hasDari?' class="menu-name-fallback" lang="en" dir="ltr"':' dir="auto"',descAttrs=lang==='fa'&&!it.description_dari&&it.description&&!displayItemDescriptionIsTranslatedFallback(it)?' class="menu-desc-fallback" lang="en" dir="ltr"':' dir="auto"',image=resilientImageMarkup(it.image_url,name),unavailable=it.is_available===false,media=`${image}<div class="menu-photo-placeholder premium-menu-placeholder media-fallback" aria-label="${lang==='fa'?'عکس غذا اضافه نشده':'Dish photo not added'}"${image?' hidden':''}><span>${lang==='fa'?'عکس اضافه نشده':'Photo not added'}</span></div>`;return `<article class="menu-item public-menu-item premium-menu-card ae-dish-card${unavailable?' menu-item-unavailable':''}" data-dish-id="${esc(it.id??'')}" data-dish-template="ae-food-frame-v1"><div class="menu-item-media ae-food-frame">${media}</div><div class="menu-item-copy"><h3${nameAttrs}>${esc(name)}</h3>${showDesc?`<p${descAttrs}>${esc(desc)}</p>`:''}${unavailable?`<span class="ae-soldout">${lang==='fa'?'موقتاً ناموجود':'Temporarily unavailable'}</span>`:''}<div class="menu-card-foot"><div class="price menu-price" dir="${lang==='fa'?'rtl':'ltr'}">${esc(publicMenuPrice(it))}</div>${browseAddButton(it,r,name)}</div>${priceConfirmationMarkup(it,r)}${dishConfirmedDetailsMarkup(it,r)}</div></article>`}
function ownerClaimMarkup(r){if(!r||r.is_verified_listing)return '';const claimUrl=`/claim?restaurant=${encodeURIComponent(String(r.id||''))}`;return `<div class="directory-owner directory-owner-v2" style="margin-top:20px"><span><b>${esc(lang==='fa'?'مالک یا مدیر این رستورانت هستید؟':'Own or manage this restaurant?')}</b><small>${esc(lang==='fa'?'پس از تأیید، معلومات این رستورانت را مدیریت کنید.':'Claim it to manage this restaurant’s information after verification.')}</small></span><a class="btn btn-light" href="${esc(claimUrl)}">${esc(t('claimRestaurant'))}</a></div>`}
function directoryContactMarkup(r,menu={}){const numbers=[...(Array.isArray(r.phone_numbers)?r.phone_numbers:[]),r.phone,r.phone2].filter(Boolean).filter((value,index,list)=>list.indexOf(value)===index),checked=formatCheckedDate(r.public_menu_checked_at||r.source_checked_at||''),description=displayDesc(r),claimUrl=`/claim?restaurant=${encodeURIComponent(String(r.id||''))}`,items=Array.isArray(menu.items)?menu.items:[],rawCategories=Array.isArray(menu.categories)?menu.categories:[],categories=rawCategories.length?rawCategories:[{id:'all',name:'Menu',name_dari:'منو'}],matchedCategories=categories.map(category=>({category,items:category.id==='all'?items:items.filter(item=>String(item.category_id||'')===String(category.id||''))})).filter(group=>group.items.length),usableCategories=matchedCategories.length?matchedCategories:[{category:{id:'all',name:'Menu',name_dari:'منو'},items}],menuMarkup=items.length?`<section class="directory-public-menu"><div class="directory-menu-head"><div><h2>${esc(t('publicMenu'))}</h2>${pricePolicyMarkup(r)}</div></div><div class="menu-category-browser directory-category-browser" id="directoryMenuBrowser"><aside class="menu-category-rail" aria-label="${esc(lang==='fa'?'دسته‌های منو':'Menu categories')}"><span class="menu-category-label">${esc(lang==='fa'?'دسته‌ها':'Categories')}</span><div class="menu-category-options" role="tablist">${usableCategories.map((group,index)=>{const category=group.category,hasDari=Boolean(category.name_dari)||String(category.name||'').split('|').length>1,name=categoryDisplayName(category),nameAttrs=lang==='fa'&&!hasDari&&!CATEGORY_FA[category.name]?' lang="en" dir="ltr"':' dir="auto"';return `<button type="button" role="tab" class="menu-category-option${index===0?' active':''}" aria-selected="${index===0?'true':'false'}" data-label="${esc(name)}" onclick="selectMenuCategory(this,'directoryCat${index}','directoryMenuBrowser')" ${index===0?'tabindex="0"':'tabindex="-1"'}><span${nameAttrs}>${esc(name)}</span><small>${group.items.length}</small></button>`}).join('')}</div></aside><div class="menu-category-content"><div class="menu-category-mobile-head"><span>${esc(lang==='fa'?'دسته انتخاب‌شده':'Selected category')}</span><strong class="menu-current-category">${esc((()=>{const c=usableCategories[0]?.category;return c?categoryDisplayName(c):'Menu'})())}</strong></div>${usableCategories.map((group,index)=>{const category=group.category,hasDari=Boolean(category.name_dari)||String(category.name||'').split('|').length>1,name=categoryDisplayName(category),nameAttrs=lang==='fa'&&!hasDari&&!CATEGORY_FA[category.name]?' class="menu-category-fallback" lang="en" dir="ltr"':' dir="auto"';return `<section class="directory-menu-section menu-category-panel${index===0?' active':''}" id="directoryCat${index}" role="tabpanel" ${index===0?'':'hidden'}><div class="menu-section-heading"><h3${nameAttrs}>${esc(name)}</h3><span class="menu-item-count">${group.items.length} ${esc(lang==='fa'?'قلم':'items')}</span></div><div class="directory-menu-grid">${group.items.map(item=>publicMenuItemMarkup(item,r)).join('')}</div></section>`}).join('')}</div></div></section>`:'';return `<article class="directory-detail directory-detail-v2"><div class="directory-summary"><div><h2>${esc(displayName(r))}</h2>${description?`<p>${esc(description)}</p>`:''}</div><div class="directory-contact-list directory-primary-actions">${numbers.map((number,index)=>`<a class="${index===0?'btn btn-primary':'directory-phone-link'}" href="${esc(phoneHref(number))}">${index===0?`☎ ${esc(t('contactRestaurant'))}`:`☎ <bdi class="phone-number" dir="ltr">${esc(number)}</bdi>`}</a>`).join('')}</div></div>${menuMarkup}<div class="directory-owner directory-owner-v2"><span><b>${esc(lang==='fa'?'مالک یا مدیر این رستورانت هستید؟':'Own or manage this restaurant?')}</b><small>${esc(lang==='fa'?'پس از تأیید، معلومات این رستورانت را مدیریت کنید.':'Claim it to manage this restaurant’s information after verification.')}</small></span><a class="btn btn-light" href="${esc(claimUrl)}">${esc(t('claimRestaurant'))}</a></div></article>`}
function menuItemMarkup(it,r){const available=it.is_available!==false,price=Number(it.price||0),hasDari=Boolean(it.name_dari),name=lang==='fa'&&hasDari?it.name_dari:it.name,desc=displayItemDescription(it),nameAttrs=lang==='fa'&&!hasDari?' class="menu-name-fallback" lang="en" dir="ltr"':' dir="auto"',descAttrs=lang==='fa'&&!it.description_dari&&it.description&&!displayItemDescriptionIsTranslatedFallback(it)?' class="menu-desc-fallback" lang="en" dir="ltr"':' dir="auto"',popular=it.is_popular?`<span class="smart-reason">★ ${lang==='fa'?'محبوب':'Popular'}</span>`:'',image=resilientImageMarkup(it.image_url,name),media=`${image}<div class="menu-photo-placeholder premium-menu-placeholder media-fallback" aria-label="${lang==='fa'?'عکس غذا اضافه نشده':'Dish photo not added'}"${image?' hidden':''}><span>${lang==='fa'?'عکس اضافه نشده':'Photo not added'}</span></div>`;return `<article class="menu-item premium-menu-card ae-dish-card ${available?'':'menu-item-unavailable'}" data-dish-id="${esc(it.id??'')}" data-dish-template="ae-food-frame-v1"><div class="menu-item-media ae-food-frame">${media}</div><div class="menu-item-copy"><h3${nameAttrs}>${esc(name)}</h3>${desc?`<p${descAttrs}>${esc(desc)}</p>`:''}<div class="price menu-price" dir="${lang==='fa'?'rtl':'ltr'}">${price>0?menuMoney(price):t('pricePending')}</div>${priceConfirmationMarkup(it,r)}${dishConfirmedDetailsMarkup(it,r,true)}${popular}${!available?`<span class="ae-soldout">${lang==='fa'?'موقتاً ناموجود':'Temporarily unavailable'}</span>`:''}</div>${isProvisionalListing(r)?browseAddButton(it,r,name):`<button class="add-btn" aria-label="${lang==='fa'?'افزودن '+esc(name):'Add '+esc(name)}" ${price<=0||!available?'disabled':''} onclick="openItem('${esc(r.id)}','${esc(it.id)}')">+</button>`}</article>`}
async function initRestaurantPage(){
  const hero=$('#storeHero'),content=$('#menuContent');
  if(!hero||!content)return;
  await loadData();
  const id=new URLSearchParams(location.search).get('id');
  const candidates=restaurants.filter(isCustomerVisibleRestaurant);
  const r=id?candidates.find(item=>matchesRestaurantRoute(item,id)):(candidates.filter(isOrderableRestaurant).sort(compareRecommended)[0]||candidates[0]);
  if(!r&&restaurantDataTimeoutError)throw restaurantDataTimeoutError;
  if(!r){
    currentRestaurant=null;
    window.currentRestaurant=null;
    const message=lang==='fa'?'رستورانت پیدا نشد.':'Restaurant not found.';
    document.title=lang==='fa'?'رستورانت پیدا نشد | Afghan Eats':'Restaurant not found | Afghan Eats';
    setMeta('meta[name="robots"]','content','noindex,follow');
    hero.innerHTML='';
    hero.classList.remove('store-hero-loading');
    hero.removeAttribute('aria-busy');
    $('#storeTabs').innerHTML='';
    document.querySelector('.cart-panel')?.classList.add('hidden');
    content.innerHTML=`<div class="notice restaurant-not-found"><b>${esc(message)}</b><a class="btn btn-primary" href="/restaurants">${esc(lang==='fa'?'مشاهده رستورانت‌ها':'Browse restaurants')}</a></div>`;
    return;
  }
  const directory=isDirectoryListing(r),provisional=isProvisionalListing(r),preview=Boolean(provisional||(r?.menu_preview_only&&!isConfirmedPartner(r))),address=localStorage.getItem('ae_address')?.trim(),orderable=!directory&&!preview&&isOrderableRestaurant(r),browseOnly=!orderingAvailable()||!orderable||directory||preview;
  if((directory||preview)&&restaurantDataTimeoutError&&!(r?._items||[]).length)throw restaurantDataTimeoutError;
  if(!browseOnly){
    if(mode==='pickup')r._deliveryQuote=await requestDeliveryQuote(r,{fulfillment:'pickup'}).catch(()=>({deliveryFee:0,etaMin:r.delivery_time_min??null,etaMax:r.delivery_time_max??null,source:'pickup'}));
    else if(address)r._deliveryQuote=await requestDeliveryQuote(r,{fulfillment:'delivery',area:address,address}).catch(()=>null);
  }
  currentRestaurant=r;
  window.currentRestaurant=r;
  updateRestaurantSeo(r);
  const review=directory||preview||browseOnly?null:trustedRating(r),open=r.is_open,verified=isConfirmedPartner(r),ratingText=directory?t('directoryListing'):preview?t('publicMenu'):review?`★ ${review.rating.toFixed(1)} (${review.count} ${t('reviews')})`:(lang==='fa'?'هنوز نظر تأییدشده‌ای ثبت نشده':'No verified reviews yet'),image=resilientRestaurantImageMarkup(mediaCandidates(r),displayName(r),'decoding="async" fetchpriority="high" referrerpolicy="no-referrer"'),heroPlaceholder=restaurantProfileCover('hero',Boolean(image)),heroMedia=`${image}${heroPlaceholder}`;
  let statusText,statusClass,verifyText,detailsMarkup='';
  if(browseOnly){
    statusText=t('orderingNotActive');statusClass='paused';verifyText='';
  } else {
    statusText=open===true?t('open'):open===false?t('closed'):(lang==='fa'?'ساعات کاری تأیید نشده':'Hours unconfirmed');
    statusClass=open?'':'closed';
    verifyText=verified?t('verified'):t('detailsConfirming');
    const details=[];
    if(r.has_takeaway===true)details.push(t('pickupOnly'));
    if(r.has_delivery===true)details.push(lang==='fa'?'ارسال':'Delivery');
    const quote=mode==='delivery'&&address?r._deliveryQuote:null;
    if(quote?.deliveryFee!=null)details.push(money(quote.deliveryFee));
    if(quote?.etaMin!=null&&quote?.etaMax!=null)details.push(`${quote.etaMin}–${quote.etaMax} ${t('min')}`);
    if(review)details.push(ratingText);
    detailsMarkup=details.map(value=>`<bdi>${esc(value)}</bdi>`).join(' · ');
  }
  const label=listingLabel(r);
  hero.innerHTML=browseOnly?`<section class="store-hero directory-store-hero ae-browse-hero">${heroMedia}<div class="store-overlay"><div class="container store-title directory-store-title"><div class="store-badges">${provisional?provisionalBadgeMarkup(r):`<span class="status-pill inline directory">${esc(label)}</span>`}</div><h1>${esc(displayName(r))}</h1><p class="store-cuisine">${esc(cuisineText(r))}</p><p class="store-address">📍 ${esc(restaurantAddress(r))}</p></div></div></section>`:`<section class="store-hero">${heroMedia}<div class="store-overlay"><div class="container store-title"><div class="store-badges"><span class="status-pill inline ${statusClass}">${esc(statusText)}</span>${verified?`<span class="verify">✓ ${esc(verifyText)}</span>`:''}${provisionalBadgeMarkup(r)}</div><h1>${esc(displayName(r))}</h1><p class="store-cuisine">${esc(cuisineText(r))}</p>${detailsMarkup?`<p class="store-meta-line">${detailsMarkup}</p>`:''}<p class="store-address">📍 ${esc(restaurantAddress(r))}</p></div></div></section>`;
  hero.removeAttribute('aria-busy');
  document.dispatchEvent(new Event('ae:restaurant-ready'));
  if(browseOnly){
    const m=await getMenu(r);
    currentMenuItems=m.items||[];
    window.currentMenuItems=currentMenuItems;
    $('#storeTabs').innerHTML='';
    document.querySelector('.store-tabs')?.classList.add('directory-tabs');
    document.querySelector('.menu-layout')?.classList.add('directory-layout');
    const browseCartPanel=document.querySelector('.cart-panel');
    if(browseCartPanel){if(cart.length){browseCartPanel.classList.remove('hidden');browseCartPanel.dataset.hasItems='true'}else browseCartPanel.classList.add('hidden')}
    if(directory||preview){
      content.innerHTML=directoryContactMarkup(r,m);
    } else {
      const cats=(m.categories||[]).length?m.categories:[{id:'all',name:'Menu',name_dari:'منو'}],matchedGroups=cats.map(c=>({category:c,items:c.id==='all'?currentMenuItems:currentMenuItems.filter(x=>x.category_id===c.id)})).filter(group=>group.items.length),groups=matchedGroups.length?matchedGroups:(currentMenuItems.length?[{category:{id:'all',name:'Menu',name_dari:'منو'},items:currentMenuItems}]:[]);
      content.innerHTML=`<div class="browse-only-menu">${groups.length?`<div class="menu-category-browser active-category-browser" id="browseMenuBrowser"><aside class="menu-category-rail" aria-label="${esc(lang==='fa'?'دسته‌های منو':'Menu categories')}"><span class="menu-category-label">${esc(lang==='fa'?'دسته‌ها':'Categories')}</span><div class="menu-category-options" role="tablist">${groups.map((group,index)=>{const c=group.category,hasDari=Boolean(c.name_dari),name=categoryDisplayName(c),nameAttrs=lang==='fa'&&!hasDari&&!CATEGORY_FA[c.name]?' lang="en" dir="ltr"':' dir="auto"';return `<button type="button" role="tab" class="menu-category-option${index===0?' active':''}" aria-selected="${index===0?'true':'false'}" data-label="${esc(name)}" onclick="selectMenuCategory(this,'browseCat${index}','browseMenuBrowser')" ${index===0?'tabindex="0"':'tabindex="-1"'}><span${nameAttrs}>${esc(name)}</span><small>${group.items.length}</small></button>`}).join('')}</div></aside><div class="menu-category-content"><div class="menu-category-mobile-head"><span>${esc(lang==='fa'?'دسته انتخاب‌شده':'Selected category')}</span><strong class="menu-current-category">${esc((()=>{const c=groups[0]?.category;return c?categoryDisplayName(c):''})())}</strong></div>${groups.map((group,index)=>{const c=group.category,hasDari=Boolean(c.name_dari),categoryName=categoryDisplayName(c),categoryAttrs=lang==='fa'&&!hasDari&&!CATEGORY_FA[c.name]?' class="menu-category-fallback" lang="en" dir="ltr"':' dir="auto"';return `<section class="menu-section premium-menu-section menu-category-panel${index===0?' active':''}" id="browseCat${index}" role="tabpanel" ${index===0?'':'hidden'}><div class="menu-section-heading"><h2${categoryAttrs}>${esc(categoryName)}</h2><span class="menu-item-count">${group.items.length} ${esc(lang==='fa'?'قلم':'items')}</span></div><div class="menu-card-grid">${group.items.map(it=>publicMenuItemMarkup(it,r)).join('')}</div></section>`}).join('')}</div></div>`:`<p class="muted">${lang==='fa'?'منو در حال تأیید است.':'Menu is being confirmed.'}</p>`}</div>`;
    }
    if(!directory&&!preview)content.insertAdjacentHTML('beforeend',ownerClaimMarkup(r));
    window.mountMenuFinder?.(content,currentMenuItems);
    window.addRepresentativePhotoNote?.(content,currentMenuItems);
    window.AEBasketPreview?.mount();
    return;
  }
  document.getElementById('aePreviewBasketBar')?.remove();
  const m=await getMenu(r);
  currentMenuItems=m.items||[];
  window.currentMenuItems=currentMenuItems;
  const cats=(m.categories||[]).length?m.categories:[{id:'all',name:'Menu',name_dari:'منو'}],matchedGroups=cats.map(c=>({category:c,items:c.id==='all'?currentMenuItems:currentMenuItems.filter(x=>x.category_id===c.id)})).filter(group=>group.items.length),groups=matchedGroups.length?matchedGroups:(currentMenuItems.length?[{category:{id:'all',name:'Menu',name_dari:'منو'},items:currentMenuItems}]:[]);
  $('#storeTabs').innerHTML='';
  document.querySelector('.store-tabs')?.classList.add('menu-tabs-replaced');
  content.innerHTML=groups.length?`<div class="menu-category-browser active-category-browser" id="activeMenuBrowser"><aside class="menu-category-rail" aria-label="${esc(lang==='fa'?'دسته‌های منو':'Menu categories')}"><span class="menu-category-label">${esc(lang==='fa'?'دسته‌ها':'Categories')}</span><div class="menu-category-options" role="tablist">${groups.map((group,index)=>{const c=group.category,hasDari=Boolean(c.name_dari),name=categoryDisplayName(c),nameAttrs=lang==='fa'&&!hasDari&&!CATEGORY_FA[c.name]?' lang="en" dir="ltr"':' dir="auto"';return `<button type="button" role="tab" class="menu-category-option${index===0?' active':''}" aria-selected="${index===0?'true':'false'}" data-label="${esc(name)}" onclick="selectMenuCategory(this,'activeCat${index}','activeMenuBrowser')" ${index===0?'tabindex="0"':'tabindex="-1"'}><span${nameAttrs}>${esc(name)}</span><small>${group.items.length}</small></button>`}).join('')}</div></aside><div class="menu-category-content"><div class="menu-category-mobile-head"><span>${esc(lang==='fa'?'دسته انتخاب‌شده':'Selected category')}</span><strong class="menu-current-category">${esc((()=>{const c=groups[0]?.category;return c?categoryDisplayName(c):''})())}</strong></div>${groups.map((group,index)=>{const c=group.category,hasDari=Boolean(c.name_dari),categoryName=categoryDisplayName(c),categoryAttrs=lang==='fa'&&!hasDari&&!CATEGORY_FA[c.name]?' class="menu-category-fallback" lang="en" dir="ltr"':' dir="auto"';return `<section class="menu-section premium-menu-section menu-category-panel${index===0?' active':''}" id="activeCat${index}" role="tabpanel" ${index===0?'':'hidden'}><div class="menu-section-heading"><h2${categoryAttrs}>${esc(categoryName)}</h2><span class="menu-item-count">${group.items.length} ${esc(lang==='fa'?'قلم':'items')}</span></div><div class="menu-card-grid">${group.items.map(it=>menuItemMarkup(it,r)).join('')}</div></section>`}).join('')}</div></div>`:`<p class="muted">${lang==='fa'?'منو در حال تأیید است.':'Menu is being confirmed.'}</p>`;
  window.mountMenuFinder?.(content, currentMenuItems);
  window.addRepresentativePhotoNote?.(content,currentMenuItems);
  renderCart();
  setTimeout(()=>{if(typeof trustLoadReviews==='function')trustLoadReviews()},150);
}
let modalReturnFocus=null;function openItem(rid,iid){if(!orderingAvailable())return;const targetRestaurant=restaurants.find(r=>r.id===rid)||currentRestaurant;if(isProvisionalListing(targetRestaurant))return;currentRestaurant=targetRestaurant;currentItem=currentMenuItems.find(i=>i.id===iid);if(!currentItem)return;modalReturnFocus=document.activeElement;$('#modalTitle').textContent=lang==='fa'&&currentItem.name_dari?currentItem.name_dari:currentItem.name;$('#modalDesc').textContent=lang==='fa'?(currentItem.description_dari||''):(currentItem.description||'');$('#modalPrice').textContent=menuMoney(currentItem.price);$('#modalPrice').dir=lang==='fa'?'rtl':'ltr';const modal=$('#itemModal');modal?.classList.add('open');modal?.setAttribute('aria-hidden','false');modal?.querySelector('button')?.focus()}function closeModal(){const modal=$('#itemModal');modal?.classList.remove('open');modal?.setAttribute('aria-hidden','true');modalReturnFocus?.focus?.();modalReturnFocus=null}
function saveCart(){localStorage.setItem('ae_cart',JSON.stringify(cart));updateBadge()}function updateBadge(){const n=cart.reduce((s,i)=>s+i.qty,0);$$('.cart-count').forEach(e=>e.textContent=n)}
function addCurrent(){if(!orderingAvailable())return;if(!currentRestaurant||!currentItem||isProvisionalListing(currentRestaurant))return;if(cart.length&&cart[0].restaurantId!==currentRestaurant.id&&!confirm(lang==='fa'?'سبد فعلی پاک شود؟':'Clear your current basket and order from this restaurant?'))return;if(cart.length&&cart[0].restaurantId!==currentRestaurant.id)cart=[];const x=cart.find(i=>i.id===currentItem.id);if(x)x.qty++;else cart.push({id:currentItem.id,restaurantId:currentRestaurant.id,restaurantName:displayName(currentRestaurant),name:lang==='fa'&&currentItem.name_dari?currentItem.name_dari:currentItem.name,price:Number(currentItem.price),qty:1});saveCart();closeModal();renderCart()}
function qty(id,d){const i=cart.find(x=>x.id===id);if(!i)return;i.qty+=d;if(i.qty<=0)cart=cart.filter(x=>x.id!==id);saveCart();renderCart()}
function totals(){const subtotal=cart.reduce((s,i)=>s+Number(i.price||0)*Math.max(1,Number(i.qty||1)),0),r=restaurants.find(x=>x.id===cart[0]?.restaurantId),quoted=r?._deliveryQuote?.deliveryFee,deliveryUnknown=mode!=='pickup'&&quoted==null&&r?.delivery_fee_min==null,delivery=mode==='pickup'?0:Number(quoted??r?.delivery_fee_min??0),service=Math.round(subtotal*.03),discount=0;return{subtotal,delivery,deliveryUnknown,service,discount,total:Math.max(0,subtotal+delivery+service)}}
function updateMobileBasket(){const bar=$('#mobileBasketBar');if(!bar)return;const count=cart.reduce((s,i)=>s+i.qty,0),total=cart.length?totals().total:0;bar.classList.toggle('show',count>0);bar.setAttribute('aria-hidden',String(count===0));const c=bar.querySelector('[data-basket-count]'),v=bar.querySelector('[data-basket-total]');if(c)c.textContent=String(count);if(v)v.textContent=money(total)}
function syncWhatsAppOrderButton(){window.AfghanEatsWhatsApp?.updateButton?.({restaurant:currentRestaurant,restaurantName:currentRestaurant?displayName(currentRestaurant):'',items:cart})}
function renderCart(){syncWhatsAppOrderButton();const e=$('#cartItems');if(!e){updateMobileBasket();syncCheckoutButton();return}if(e.closest('.cart-panel'))e.closest('.cart-panel').dataset.hasItems=String(cart.length>0);if(!cart.length){e.innerHTML=`<p class="muted">${esc(t('empty'))}</p>`;updateTotals({subtotal:0,delivery:0,service:0,discount:0,total:0});updateMobileBasket();syncCheckoutButton();return}e.innerHTML=cart.map(i=>{const id=esc(i.id),name=esc(i.name),qtyValue=Math.max(1,Number(i.qty||1));return`<div class="cart-row"><div><b>${name}</b><div>${money(Number(i.price||0)*qtyValue)}</div></div><div class="qty"><button type="button" data-item-id="${id}" onclick="qty(this.dataset.itemId,-1)" aria-label="${lang==='fa'?'کم‌کردن تعداد':'Decrease quantity'}">−</button><span aria-live="polite">${qtyValue}</span><button type="button" data-item-id="${id}" onclick="qty(this.dataset.itemId,1)" aria-label="${lang==='fa'?'افزودن تعداد':'Increase quantity'}">+</button></div></div>`}).join('');updateTotals(totals());updateMobileBasket();syncCheckoutButton()}
function updateTotals(x){[['cartSubtotal',x.subtotal],['cartService',x.service],['cartDiscount',-x.discount],['cartTotal',x.total]].forEach(([i,v])=>{if($('#'+i))$('#'+i).textContent=money(v)});if($('#cartDelivery'))$('#cartDelivery').textContent=x.deliveryUnknown?t('feeTbd'):money(x.delivery)}function applyPromo(){const code=$('#promo')?.value.trim().toUpperCase()||'';sessionStorage.removeItem('ae_discount');if(code)sessionStorage.setItem('ae_promo',code);else sessionStorage.removeItem('ae_promo');if($('#promoMsg'))$('#promoMsg').textContent=code?(lang==='fa'?'کد ذخیره شد و هنگام ثبت سفارش در سرور بررسی می‌شود.':'Code saved and will be verified by the order server.'):(lang==='fa'?'کد تخفیف را وارد کنید.':'Enter a promo code.');renderCart()}
function normalizeCheckoutLocation(value){
  if(!value||String(value?.accuracy||'').trim().toLowerCase()==='unresolved')return null;
  const lat=Number(value?.lat??value?.latitude),lng=Number(value?.lng??value?.lon??value?.longitude);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&(Math.abs(lat)>0.000001||Math.abs(lng)>0.000001)?{lat,lng}:null
}
function captureDeliveryLocation(){
  const button=$('#checkoutLocationPrompt'),status=$('#checkoutLocationState');
  if(!navigator.geolocation)return;
  window.AE_DELIVERY_LOCATION=null;
  if(button)button.disabled=true;
  navigator.geolocation.getCurrentPosition(
    pos=>{
      const lat=Number(pos?.coords?.latitude),lng=Number(pos?.coords?.longitude);
      if(Number.isFinite(lat)&&Number.isFinite(lng)){
        window.AE_DELIVERY_LOCATION={lat,lng};
        if(status){
          status.textContent=lang==='fa'?'موقعیت ثبت شد ✓':'Location captured ✓';
          status.dataset.state='captured'
        }
      }
      if(button)button.disabled=false
    },
    ()=>{
      if(button)button.disabled=false
    },
    {enableHighAccuracy:true,timeout:10000,maximumAge:0}
  )
}
window.captureDeliveryLocation=captureDeliveryLocation;
async function placeOrder(e){e.preventDefault();if(!orderingAvailable())return;const er=$('#checkoutError'),btn=e.target.querySelector('button[type=submit]'),state=$('#orderSubmitState');if(er){er.textContent='';er.classList.add('hidden')}if(!cart.length){if(er){er.textContent=t('empty');er.classList.remove('hidden')}return}const f=new FormData(e.target),fulfillment=String(f.get('fulfillment')||mode||'delivery');if(fulfillment==='delivery'&&window.AE_CHECKOUT_QUOTE_PENDING===true){if(er){er.textContent=lang==='fa'?'لطفاً تا پایان بررسی آدرس و هزینهٔ ارسال صبر کنید.':'Wait for the delivery address and fee check to finish.';er.classList.remove('hidden')}return}if(fulfillment==='delivery'&&window.AE_CHECKOUT_QUOTE_STATUS===false){if(er){er.textContent=lang==='fa'?'پیش از ثبت سفارش، آدرس قابل ارسال را تأیید کنید.':'Confirm a deliverable address before placing the order.';er.classList.remove('hidden')}return}let scheduledFor;try{if(String(f.get('scheduleMode')||'asap')==='later'){const raw=String(f.get('scheduledFor')||'');if(!raw)throw new Error(lang==='fa'?'تاریخ و زمان سفارش را انتخاب کنید.':'Choose a scheduled date and time.');scheduledFor=new Date(raw).toISOString()}}catch(error){if(er){er.textContent=error.message;er.classList.remove('hidden')}return}const x=totals(),r=restaurants.find(z=>z.id===cart[0].restaurantId)||{id:cart[0].restaurantId,name:cart[0].restaurantName},deliveryLocation=fulfillment==='delivery'?normalizeCheckoutLocation(window.AE_DELIVERY_LOCATION):null,p={restaurantId:r.id,restaurantName:displayName(r),items:cart.map(i=>({id:i.id,quantity:i.qty,selections:i.selections||[],name:i.name,price:Number(i.price)})),subtotal:x.subtotal,deliveryFee:x.delivery,total:x.total,customerName:String(f.get('name')||''),customerPhone:String(f.get('phone')||''),deliveryArea:fulfillment==='pickup'?'Pickup':String(f.get('district')||''),deliveryAddress:fulfillment==='pickup'?'Pickup order':String(f.get('address')||''),landmark:fulfillment==='pickup'?'':String(f.get('landmark')||''),notes:String(f.get('instructions')||''),fulfillment,promoCode:String($('#promo')?.value||sessionStorage.getItem('ae_promo')||'').trim(),tipAmount:Number(f.get('tipAmount')||0),scheduledFor};if(deliveryLocation)p.deliveryLocation=deliveryLocation;try{if(btn)btn.disabled=true;if(state){state.textContent=lang==='fa'?'در حال تأیید قیمت، موجودی و ثبت سفارش…':'Confirming prices, availability and placing your order…';state.classList.add('show')}const d=await trpcMutation('orders.place',p);if(!d?.success)throw new Error(lang==='fa'?'سفارش ثبت نشد.':'Order could not be placed.');const restaurantLocation=normalizeCheckoutLocation(r?.location),saved={...d,...p,...(restaurantLocation?{restaurantLocation}:{}),total:d.pricing?.total??p.total,subtotal:d.pricing?.subtotal??p.subtotal,deliveryFee:d.pricing?.deliveryFee??p.deliveryFee,serviceFee:d.pricing?.serviceFee,discount:d.pricing?.discount,status:'placed',createdAt:new Date().toISOString()};localStorage.setItem('ae_last_order',JSON.stringify(saved));const history=JSON.parse(localStorage.getItem('ae_orders')||'[]');localStorage.setItem('ae_orders',JSON.stringify([saved,...history.filter(o=>o.orderId!==saved.orderId)].slice(0,20)));cart=[];saveCart();sessionStorage.removeItem('ae_discount');sessionStorage.removeItem('ae_promo');if(state)state.textContent=lang==='fa'?'سفارش با موفقیت ثبت شد.':'Order placed successfully.';location.href=`/order.html?id=${encodeURIComponent(d.orderId)}`}catch(error){console.error(error);if(er){er.textContent=error?.message||t('backend');er.classList.remove('hidden')}if(btn)btn.disabled=false;if(state)state.classList.remove('show')}}
function safeStoredList(key){try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value:[]}catch{return[]}}
function saveAddressCard(e){e.preventDefault();const f=new FormData(e.target),a=safeStoredList('ae_addresses');a.push({label:String(f.get('label')||''),district:String(f.get('district')||''),address:String(f.get('address')||''),landmark:String(f.get('landmark')||'')});localStorage.setItem('ae_addresses',JSON.stringify(a.slice(-8)));e.target.reset();renderAddresses()}
function renderAddresses(){const e=$('#addresses');if(!e)return;const a=safeStoredList('ae_addresses');e.innerHTML=a.length?a.map(x=>`<div class="saved-card"><b>${esc(x.label)}</b><p>${esc(x.address)}, ${esc(x.district)}</p></div>`).join(''):`<p class="muted">${lang==='fa'?'هنوز آدرسی ذخیره نشده است.':'No saved addresses yet.'}</p>`}
function renderLocalOrders(){/* The dedicated history hub owns its full guest/member list; never overwrite it after async catalog loading. */if(document.body?.classList.contains('orders-page'))return;const e=$('#orderHistory');if(!e)return;let o=null;try{o=JSON.parse(localStorage.getItem('ae_last_order')||'null')}catch{}e.innerHTML=o?`<div class="order-card"><b>${esc(o.orderNumber||o.order_number||(lang==='fa'?'سفارش اخیر':'Recent order'))}</b><p>${esc(o.restaurantName||'')} · ${money(o.total)}</p><a class="btn btn-light" href="/order.html?id=${encodeURIComponent(o.orderId||o.id||'')}">${esc(t('track'))}</a></div>`:`<p class="muted">${lang==='fa'?'سفارش اخیری در این دستگاه نیست.':'No recent orders on this device.'}</p>`}
const DELIVERY_QUOTE_TTL=5*60*1000;function quoteCacheKey(r,fulfillment,area,address){return`ae_quote:${r.id}:${fulfillment}:${String(area).trim().toLowerCase()}:${String(address).trim().toLowerCase()}`}function clearQuoteCache(){for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('ae_quote:'))sessionStorage.removeItem(key)}}
function readQuoteCache(key){try{const item=JSON.parse(sessionStorage.getItem(key)||'null');if(item&&Date.now()-Number(item.savedAt||0)<DELIVERY_QUOTE_TTL)return item.quote}catch{}return null}
async function requestDeliveryQuote(r,{fulfillment=mode,area='',address='',fresh=false}={}){if(!r?.id)throw new Error('Restaurant is unavailable');const key=quoteCacheKey(r,fulfillment,area,address),cached=!fresh&&readQuoteCache(key);if(cached)return cached;const quote=await trpcQuery('orders.quote',{restaurantId:r.id,fulfillment,deliveryArea:area||address||undefined,deliveryAddress:address||area||undefined});try{sessionStorage.setItem(key,JSON.stringify({savedAt:Date.now(),quote}))}catch{}return quote}
let deliveryContextPromise = null;
let deliveryContextGeneration = 0;
async function hydrateDeliveryContext() {
  if (document.body?.classList.contains('restaurant-page') || document.body?.classList.contains('checkout-page') || document.querySelector('form[onsubmit*="placeOrder"]')) return;
  if (deliveryContextPromise) return deliveryContextPromise;
  const generation = ++deliveryContextGeneration;
  const requestedMode = mode;
  deliveryContextPromise = (async () => {
    restaurants.forEach((restaurant) => {
      delete restaurant._deliveryUnavailable;
      if (requestedMode === 'pickup' && isOrderableRestaurant(restaurant)) {
        restaurant._deliveryQuote = {
          restaurantId: restaurant.id,
          fulfillment: 'pickup',
          deliveryFee: 0,
          minimumOrder: Number(restaurant.min_order_amount || 0),
          etaMin: restaurant.delivery_time_min ?? null,
          etaMax: restaurant.delivery_time_max ?? null,
          source: 'pickup',
        };
      }
    });
    const address = localStorage.getItem('ae_address')?.trim();
    if (requestedMode !== 'delivery' || !address) return;
    const candidates = restaurants.filter((restaurant) => isOrderableRestaurant(restaurant) && restaurant.has_delivery !== false);
    const queue = [...candidates];
    const isStillCurrent = (restaurant) => {
      if (generation !== deliveryContextGeneration || mode !== requestedMode || localStorage.getItem('ae_address')?.trim() !== address) return false;
      const checkout = $('form[onsubmit*="placeOrder"]');
      const selectedMode = checkout?.querySelector('input[name=fulfillment]:checked')?.value || mode;
      if (checkout && restaurant.id === cart[0]?.restaurantId && selectedMode === 'delivery') {
        const selectedAddress = String(checkout.elements.address?.value || '').trim();
        if (selectedAddress !== address || window.AE_CHECKOUT_QUOTE_PENDING === true) return false;
      }
      return true;
    };
    async function worker() {
      while (queue.length) {
        const restaurant = queue.shift();
        try {
          const quote = await requestDeliveryQuote(restaurant, { fulfillment: 'delivery', area: address, address });
          if (!isStillCurrent(restaurant)) continue;
          restaurant._deliveryQuote = quote;
          restaurant._deliveryUnavailable = false;
        } catch (error) {
          if (!isStillCurrent(restaurant)) continue;
          const message = String(error?.message || '');
          if (/not available|not configured|outside|coverage|service area/i.test(message)) restaurant._deliveryUnavailable = true;
          else console.warn('Delivery quote unavailable', restaurant.id, message);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  })();
  const activeContextPromise = deliveryContextPromise;
  try {
    await activeContextPromise;
  } finally {
    if (deliveryContextPromise === activeContextPromise) deliveryContextPromise = null;
  }
}
async function refreshDeliveryContext() { deliveryContextPromise = null; return hydrateDeliveryContext(); }
function renderAddressContext(){const e=$('#addressSummary');if(!e)return;const address=localStorage.getItem('ae_address')?.trim(),modeLabel=t(mode==='pickup'?'pickup':'delivery'),change=lang==='fa'?'تغییر آدرس':'Change address';e.innerHTML=address?`<span><b>${esc(modeLabel)}</b> · 📍 ${esc(address)}</span><button class="btn btn-light" type="button" onclick="localStorage.removeItem('ae_address');clearQuoteCache();location.reload()">${esc(change)}</button>`:`<span><b>${esc(modeLabel)}</b> · 📍 ${esc(t('address'))}</span>`}
function useCheckoutAddress(button){const form=$('form[onsubmit*="placeOrder"]');if(!form)return;const district=button.dataset.district||'',address=button.dataset.address||'',landmark=button.dataset.landmark||'';if(form.elements.district&&[...form.elements.district.options].some(o=>o.value===district))form.elements.district.value=district;if(form.elements.address)form.elements.address.value=address;if(form.elements.landmark)form.elements.landmark.value=landmark;scheduleCheckoutQuote();form.elements.address?.focus()}
function renderCheckoutAddressChoices(remote=[]){const host=$('#savedAddressChoices');if(!host)return;const local=safeStoredList('ae_addresses'),seen=new Set(),items=[...(Array.isArray(remote)?remote:[]),...local].filter(x=>{const key=`${x.district}|${x.address}|${x.landmark||''}`.toLowerCase();if(!x.address||seen.has(key))return false;seen.add(key);return true}).slice(0,5);host.innerHTML=items.length?`<span class="saved-address-label">${lang==='fa'?'آدرس‌های ذخیره‌شده':'Saved addresses'}</span><div class="saved-address-list">${items.map(x=>`<button class="saved-address-chip" type="button" data-district="${esc(x.district||'')}" data-address="${esc(x.address||'')}" data-landmark="${esc(x.landmark||'')}" onclick="useCheckoutAddress(this)"><b>${esc(x.label||x.district||t('saved'))}</b><small>${esc(x.address)}</small></button>`).join('')}</div>`:''}
let checkoutQuoteTimer = null;
let checkoutQuoteGeneration = 0;
window.AE_CHECKOUT_QUOTE_STATUS = null;
window.AE_CHECKOUT_QUOTE_PENDING = false;
function checkoutDeliveryFields(fulfillment) {
  $$('.delivery-only').forEach((el) => {
    el.classList.toggle('hidden', fulfillment === 'pickup');
    el.querySelectorAll('[data-delivery-required]').forEach((field) => {
      field.required = fulfillment === 'delivery';
    });
  });
}
async function refreshCheckoutDeliveryQuote() {
  if (!orderingAvailable()) { window.AE_CHECKOUT_QUOTE_PENDING = false; return; }
  const generation = ++checkoutQuoteGeneration;
  const isCurrent = () => generation === checkoutQuoteGeneration;
  const form = $('form[onsubmit*="placeOrder"]');
  const panel = $('#deliveryQuotePanel');
  if (!form || !panel) return;
  const fulfillment = String(form.querySelector('input[name=fulfillment]:checked')?.value || mode || 'delivery');
  const restaurant = restaurants.find((item) => item.id === cart[0]?.restaurantId);
  mode = fulfillment;
  localStorage.setItem('ae_mode', fulfillment);
  checkoutDeliveryFields(fulfillment);
  if (!restaurant || !cart.length) {
    window.AE_CHECKOUT_QUOTE_STATUS = false;
    window.AE_CHECKOUT_QUOTE_PENDING = false;
    panel.className = 'delivery-quote-panel notice';
    panel.textContent = t('empty');
    syncCheckoutButton();
    return;
  }
  if (fulfillment === 'pickup') {
    window.AE_CHECKOUT_QUOTE_STATUS = true;
    window.AE_CHECKOUT_QUOTE_PENDING = false;
    panel.className = 'delivery-quote-panel notice success';
    panel.textContent = lang === 'fa' ? 'دریافت حضوری انتخاب شد. هزینه ارسال ندارد.' : 'Pickup selected. No delivery fee.';
    renderCart();
    const pickupQuote = await requestDeliveryQuote(restaurant, { fulfillment: 'pickup', fresh: true }).catch(() => ({ deliveryFee: 0, minimumOrder: Number(restaurant.min_order_amount || 0), etaMin: restaurant.delivery_time_min ?? null, etaMax: restaurant.delivery_time_max ?? null, source: 'pickup' }));
    if (!isCurrent()) return;
    restaurant._deliveryQuote = pickupQuote;
    renderCart();
    syncCheckoutButton();
    return;
  }
  const area = String(form.elements.district?.value || '');
  const address = String(form.elements.address?.value || '').trim();
  const landmark = String(form.elements.landmark?.value || '').trim();
  if (address.length < 5) {
    window.AE_CHECKOUT_QUOTE_STATUS = false;
    window.AE_CHECKOUT_QUOTE_PENDING = false;
    delete restaurant._deliveryQuote;
    panel.className = 'delivery-quote-panel notice';
    panel.textContent = lang === 'fa' ? 'آدرس را وارد کنید تا هزینه و محدوده ارسال بررسی شود.' : 'Enter your address to check delivery coverage and fee.';
    renderCart();
    syncCheckoutButton();
    return;
  }
  window.AE_CHECKOUT_QUOTE_STATUS = null;
  window.AE_CHECKOUT_QUOTE_PENDING = true;
  delete restaurant._deliveryQuote;
  panel.className = 'delivery-quote-panel notice';
  panel.textContent = lang === 'fa' ? 'در حال بررسی محدوده و هزینه ارسال…' : 'Checking delivery coverage and fee…';
  syncCheckoutButton();
  renderCart();
  try {
    const nextQuote = await requestDeliveryQuote(restaurant, { fulfillment: 'delivery', area, address: `${address} ${landmark}`.trim(), fresh: true });
    if (!isCurrent()) return;
    restaurant._deliveryQuote = nextQuote;
    window.AE_CHECKOUT_QUOTE_STATUS = true;
    window.AE_CHECKOUT_QUOTE_PENDING = false;
    localStorage.setItem('ae_address', address);
    const zone = nextQuote.zone ? (lang === 'fa' ? (nextQuote.zone.nameDari || nextQuote.zone.name) : nextQuote.zone.name) : area;
    const minimum = Number(nextQuote.minimumOrder || 0);
    const eta = nextQuote.etaMin != null && nextQuote.etaMax != null ? `${nextQuote.etaMin}–${nextQuote.etaMax} ${t('min')}` : '';
    panel.className = 'delivery-quote-panel notice success';
    panel.innerHTML = `<b>✓ ${lang === 'fa' ? 'ارسال تأیید شد' : 'Delivery confirmed'}</b><span><bdi>${esc(zone || area)}</bdi> · <bdi>${money(nextQuote.deliveryFee)}</bdi>${eta ? ` · <bdi>${esc(eta)}</bdi>` : ''}${minimum ? ` · <bdi>${lang === 'fa' ? 'حداقل سفارش' : 'minimum'} ${money(minimum)}</bdi>` : ''}</span>`;
  } catch (error) {
    if (!isCurrent()) return;
    delete restaurant._deliveryQuote;
    window.AE_CHECKOUT_QUOTE_PENDING = false;
    const message = String(error?.message || '');
    const coverage = /not available|not configured|outside|coverage|service area/i.test(message);
    window.AE_CHECKOUT_QUOTE_STATUS = coverage ? false : null;
    panel.className = `delivery-quote-panel notice ${coverage ? 'error' : ''}`;
    panel.textContent = coverage ? (lang === 'fa' ? 'ارسال به این آدرس هنوز در دسترس نیست. آدرس دیگری یا دریافت حضوری را انتخاب کنید.' : 'Delivery is not available to this address yet. Try another address or choose pickup.') : (lang === 'fa' ? 'فعلاً بررسی آنلاین هزینه ارسال ممکن نیست. هزینه نهایی هنگام ثبت سفارش در سرور بررسی می‌شود.' : 'Live fee check is temporarily unavailable. The server will verify the final fee when you place the order.');
  } finally {
    if (isCurrent()) {
      renderCart();
      syncCheckoutButton();
    }
  }
}
function syncCheckoutButton() {
  const form = $('form[onsubmit*="placeOrder"]');
  const button = form?.querySelector('button[type=submit]');
  if (!button) return; if (!orderingAvailable()) { button.disabled = true; return; }
  const fulfillment = form.querySelector('input[name=fulfillment]:checked')?.value || mode;
  button.disabled = !cart.length || (fulfillment === 'delivery' && (window.AE_CHECKOUT_QUOTE_PENDING === true || window.AE_CHECKOUT_QUOTE_STATUS === false));
}
function scheduleCheckoutQuote() {
  clearTimeout(checkoutQuoteTimer);
  checkoutQuoteGeneration += 1;
  const form = $('form[onsubmit*="placeOrder"]');
  const fulfillment = form?.querySelector('input[name=fulfillment]:checked')?.value || mode;
  if (fulfillment === 'delivery') {
    window.AE_CHECKOUT_QUOTE_STATUS = null;
    window.AE_CHECKOUT_QUOTE_PENDING = true;
    const restaurant = restaurants.find((item) => item.id === cart[0]?.restaurantId);
    if (restaurant) delete restaurant._deliveryQuote;
  } else {
    window.AE_CHECKOUT_QUOTE_STATUS = true;
    window.AE_CHECKOUT_QUOTE_PENDING = false;
  }
  syncCheckoutButton();
  renderCart();
  checkoutQuoteTimer = setTimeout(() => refreshCheckoutDeliveryQuote(), 260);
}
function initCheckoutDelivery(){const form=$('form[onsubmit*="placeOrder"]');if(!form)return;const selected=form.querySelector(`input[name=fulfillment][value="${mode==='pickup'?'pickup':'delivery'}"]`);if(selected)selected.checked=true;const savedAddress=localStorage.getItem('ae_address')?.trim();if(mode==='delivery'&&savedAddress&&form.elements.address&&!String(form.elements.address.value||'').trim()){form.elements.address.value=savedAddress;const district=form.elements.district,match=district?[...district.options].find(option=>savedAddress.toLowerCase().includes(String(option.value||'').toLowerCase())):null;if(match)district.value=match.value}form.querySelectorAll('input[name=fulfillment]').forEach(el=>el.addEventListener('change',()=>{mode=el.value;localStorage.setItem('ae_mode',mode);refreshCheckoutDeliveryQuote()}));['district','address','landmark'].forEach(name=>{const el=form.elements[name];if(el){el.addEventListener('input',scheduleCheckoutQuote);el.addEventListener('change',scheduleCheckoutQuote)}});refreshCheckoutDeliveryQuote();syncCheckoutButton()}
function renderConnectivityState({restored=false}={}){let bar=$('#aeConnectivity');if(navigator.onLine&&!restored){bar?.remove();return}if(!bar){bar=document.createElement('div');bar.id='aeConnectivity';bar.className='ae-connectivity';bar.setAttribute('role','status');bar.setAttribute('aria-live','polite');document.body.prepend(bar)}bar.classList.toggle('online',navigator.onLine);bar.innerHTML=navigator.onLine?`<span>✓ ${esc(t('backOnline'))}</span>`:`<span>⚠ ${esc(t('offline'))}</span><button type="button" onclick="refreshConnectivity()">${esc(t('retry'))}</button>`;if(navigator.onLine)setTimeout(()=>bar?.remove(),3200)}
async function refreshConnectivity(){renderConnectivityState();if(!navigator.onLine)return;restaurantDataPromise=null;await loadData();await refreshLiveRestaurants();renderRestaurantSurfaces()}
window.addEventListener('offline',()=>renderConnectivityState());window.addEventListener('online',()=>{renderConnectivityState({restored:true});refreshConnectivity()});
window.addEventListener('ae:modechange',()=>{deliveryContextPromise=null;renderRestaurantSurfaces();renderCart();hydrateDeliveryContext().then(()=>{renderRestaurantSurfaces();renderCart()})});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('#itemModal')?.classList.contains('open'))closeModal()});
let aeOrderingStateInitialized=false,aeLastOrderingAvailable=null;
document.addEventListener('ae:platformstatus',event=>{const status=event.detail?.status,next=status?.orderingEnabled===true,state=next?'enabled':status?.orderingEnabled===false?'paused':'unknown';if(!aeOrderingStateInitialized){aeOrderingStateInitialized=true;aeLastOrderingAvailable=state;return}if(state===aeLastOrderingAvailable)return;aeLastOrderingAvailable=state;if(document.body.classList.contains('restaurant-page')&&window.currentRestaurant){initRestaurantPage().catch(()=>{})}else{renderRestaurantSurfaces();renderCart();if(next)hydrateDeliveryContext().then(()=>{renderRestaurantSurfaces();renderCart()})}});
document.addEventListener('DOMContentLoaded',async()=>{applyLang();setMode(mode,{silent:true});updateBadge();renderConnectivityState();await loadData();renderRestaurantSurfaces();renderCart();renderAddresses();renderLocalOrders();renderCheckoutAddressChoices();initCheckoutDelivery();hydrateDeliveryContext().then(()=>{renderRestaurantSurfaces();renderCart()})});
