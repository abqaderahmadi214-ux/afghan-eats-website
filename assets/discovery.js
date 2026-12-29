(() => {
 'use strict';
 const api='https://afghaneats-api.onrender.com',results=document.getElementById('discovery-results'),status=document.getElementById('discovery-status');
 let language=localStorage.getItem('ae_lang')==='fa'?'fa':'en',places=[],menus=[],social=[],busy=false,lastSearch='idle';
 const area=document.getElementById('discovery-area'),externalMap=document.getElementById('discovery-external-map');
 const searchTerms={
   city:['restaurants in Herat Afghanistan','رستورانت‌ها در هرات افغانستان'],
   dari:['رستورانت‌ها در هرات افغانستان','رستورانت‌ها در هرات افغانستان'],
   gulha:['restaurants Chawk Gulha Herat Afghanistan','رستورانت‌ها چهارراه گل‌ها هرات افغانستان'],
   mustofiat:['restaurants Mustofiat Herat Afghanistan','رستورانت‌ها مستوفیت هرات افغانستان'],
   jebrael:['restaurants Jebrael Herat Afghanistan','رستورانت‌ها جبرئیل هرات افغانستان'],
   airport:['restaurants Airport Road Herat Afghanistan','رستورانت‌ها جاده میدان هوایی هرات افغانستان'],
   cafes:['cafés in Herat Afghanistan','کافه‌ها در هرات افغانستان'],
   fastfood:['fast food in Herat Afghanistan','فست‌فود در هرات افغانستان']
 };
 function updateExternalMap(){
   if(!externalMap)return;
   const words=searchTerms[area.value]||searchTerms.city;
   externalMap.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(words[language==='fa'?1:0]);
 }
 function renderStatus(){
   if(lastSearch==='loading')status.textContent=text('Searching Google Maps…','در حال جستجو در گوگل مپس…');
   else if(lastSearch==='unavailable')status.textContent=text('In-page search is unavailable. Open Google Maps to search the selected area directly.','جستجوی داخل صفحه در دسترس نیست. برای جستجوی مستقیم منطقهٔ انتخاب‌شده، گوگل مپس را باز کنید.');
   else if(lastSearch==='done')status.textContent=places.length?text(places.length+' live Google Maps results. These are not Afghan Eats order listings.',new Intl.NumberFormat('fa-AF').format(places.length)+' نتیجه از گوگل مپس. این نتایج در افغان ایتس قابل سفارش نیستند.'):text('No in-page results. Try the direct Google Maps search.','نتیجه‌ای در صفحه پیدا نشد. جستجوی مستقیم در گوگل مپس را امتحان کنید.');
   else status.textContent=text('Choose an area to search, or open Google Maps directly.','منطقه‌ای را برای جستجو انتخاب کنید یا گوگل مپس را مستقیم باز کنید.');
 }
 area.addEventListener('change',updateExternalMap);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=(en,fa)=>language==='fa'?fa:en;
 function url(v){try{const u=new URL(String(v));return u.protocol==='https:'?u.href:null}catch{return null}}
 function link(href,label){const u=url(href);return u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:''}
 async function query(path,input){const r=await fetch(`${api}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({json:input??null}))}`,{cache:'no-store'}),d=await r.json();if(!r.ok||d.error)throw Error(d.error?.json?.message||d.error?.message||text('Discovery is temporarily unavailable.','جستجو موقتاً در دسترس نیست.'));return d.result.data.json??d.result.data}
 function renderPlaces(){results.innerHTML=places.map(p=>`<article class="discovery-card">${p.photo?`<figure><img loading="lazy" src="${esc(p.photo.url||`${api}/api/restaurant-discovery/photo?grant=${encodeURIComponent(p.photo.grant)}`)}" alt="${esc(p.name)}"><figcaption>${text('Photo:','عکس:')} ${p.photo.authors.map(a=>link(a.uri,a.displayName)||esc(a.displayName)).join(', ')} · ${link(p.photo.sourceUrl,text('Source photo on Google Maps','عکس اصلی در گوگل مپس'))}</figcaption></figure>`:''}<div class="discovery-card-body"><h3>${esc(p.name)}</h3><p>${esc(p.address)}</p><p><bdi dir="ltr">${esc(p.latitude)}, ${esc(p.longitude)}</bdi></p>${p.phone?`<p><bdi dir="ltr">${esc(p.phone)}</bdi></p>`:''}${p.businessStatus&&p.businessStatus!=='OPERATIONAL'?`<p>${text('Google status:','وضعیت در گوگل:')} ${esc(p.businessStatus.replaceAll('_',' ').toLowerCase())}</p>`:''}<div class="discovery-links">${link(p.mapsUrl,text('View on Google Maps','مشاهده در گوگل مپس'))}${link(p.website,text('Restaurant website / menu','وب‌سایت / منوی رستورانت'))}</div>${p.attributions?.length?`<p>${p.attributions.map(a=>link(a.providerUri,a.provider)||esc(a.provider)).join(' · ')}</p>`:''}</div></article>`).join('');results.querySelectorAll('img').forEach(i=>i.addEventListener('error',()=>{i.closest('figure').remove()},{once:true}));}
 function renderMenus(){document.getElementById('discovery-menus').innerHTML=menus.map(m=>`<article class="discovery-menu"><h3>${esc(language==='fa'?m.nameDari||m.name:m.name)}</h3><p>${link(m.sourceUrl,text('View the restaurant’s original menu','مشاهدۀ منوی اصلی رستورانت'))}</p><p class="discovery-note">${text('Public source researched','بررسی منبع عمومی')}: ${esc(m.checkedAt)} · ${text('Prices need restaurant confirmation','قیمت‌ها نیاز به تأیید رستورانت دارد')}</p><table><thead><tr><th>${text('Item','غذا')}</th><th>${text('Source price (AFN)','قیمت منبع (افغانی)')}</th></tr></thead><tbody>${m.items.map(i=>`<tr><td dir="auto">${esc(i.name)}</td><td>${esc(new Intl.NumberFormat(language==='fa'?'fa-AF':'en').format(i.priceAfn))} ؋</td></tr>`).join('')}</tbody></table></article>`).join('')}
 function renderSocial(){document.getElementById('discovery-social').innerHTML=social.length?social.map(s=>`<article class="discovery-card"><div class="discovery-card-body"><h3>${esc(s.name)}</h3><p>${esc(s.provider==='facebook'?'Facebook':'Instagram')}</p><div class="discovery-links">${link(s.source_url,text('Visit source page','مشاهدۀ صفحۀ اصلی'))}</div></div></article>`).join(''):`<p>${text('Social source links are temporarily unavailable.','لینک‌های منابع اجتماعی موقتاً در دسترس نیستند.')}</p>`}
 function setLanguage(){document.documentElement.lang=language;document.documentElement.dir=language==='fa'?'rtl':'ltr';document.body.classList.toggle('rtl',language==='fa');document.getElementById('discovery-language').textContent=language==='fa'?'English':'دری';renderPlaces();renderMenus();renderSocial();updateExternalMap();renderStatus()}
 document.getElementById('discovery-language').addEventListener('click',()=>{language=language==='fa'?'en':'fa';localStorage.setItem('ae_lang',language);setLanguage()});
 document.getElementById('discovery-search').addEventListener('submit',async e=>{
   e.preventDefault();
   if(busy)return;
   busy=true;const button=e.target.querySelector('button'),sector=area.value,requestLanguage=language;
   button.disabled=true;results.setAttribute('aria-busy','true');lastSearch='loading';renderStatus();
   try{
     const d=await query('restaurantDiscoveryAgent.browse',{sector,language:requestLanguage});
     if(!Array.isArray(d?.places))throw Error('Unexpected discovery response');
     places=d.places;lastSearch='done';
   }catch{
     // Don't load Maps JS on failure: its billing/key dialog can cover the page.
     places=[];lastSearch='unavailable';
   }finally{
     renderPlaces();renderStatus();busy=false;button.disabled=false;results.setAttribute('aria-busy','false');
   }
 });
 try{const cart=JSON.parse(localStorage.getItem('ae_cart')||'[]');if(Array.isArray(cart)){const count=cart.reduce((sum,item)=>sum+Math.max(0,Number(item.qty)||0),0);document.querySelectorAll('.cart-count').forEach(el=>el.textContent=count)}}catch{}
 setLanguage();fetch('/data/restaurant-research.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{menus=d.menus||[];renderMenus()}).catch(()=>{document.getElementById('discovery-menus').textContent=text('Menu sources are temporarily unavailable.','منابع منو موقتاً در دسترس نیستند.')});query('restaurantDiscoveryAgent.socialSources').then(d=>{social=d;renderSocial()}).catch(()=>renderSocial());
})();
