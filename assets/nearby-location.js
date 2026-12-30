/* Location-aware browsing, only after the visitor chooses the real device
   permission prompt. Approximate coordinates stay in this browser tab/session:
   no customer coordinates, permission state or address are sent to any API. */
(() => {
 'use strict';
 const KEY='ae_nearby_session_v1', SKIP='ae_nearby_prompt_dismissed_v1';
 const isFa=()=>document.documentElement.lang==='fa';
 const copy=(en,fa)=>isFa()?fa:en;
 const session=(key,value)=>{try { if(value===undefined)return sessionStorage.getItem(key);if(value===null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,value); }catch{}};
 const checked=(lat,lng)=>Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&(lat!==0||lng!==0);
 const inHerat=p=>p&&p.lat>=34&&p.lat<=34.5&&p.lng>=62&&p.lng<=62.4;
 // A coarse/uncertain reading should not mislead visitors into a distance ranking.
 const usableAccuracy=p=>p&&Number.isFinite(p.accuracyM)&&p.accuracyM>=0&&p.accuracyM<=1000;
 const norm=s=>String(s||'').toLowerCase().normalize('NFKC').replace(/\b(?:restaurant|resturant)\b/g,'').replace(/رستورانت|رستوران/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const phone=s=>String(s||'').replace(/[^0-9]/g,'').slice(-9);
 let location=null, mapped=[], loading=null, requestSerial=0, statusMessage='';
 try{const p=JSON.parse(session(KEY)||'null');if(p&&checked(p.lat,p.lng))location=p;}catch{}
 const welcome=document.querySelector('[data-ae-location-welcome]'),skip=document.querySelector('[data-ae-location-skip]');
 const useButtons=[...document.querySelectorAll('[data-ae-location-use]')],clearButtons=[...document.querySelectorAll('[data-ae-location-clear]')];
 if(!useButtons.length)return;
 const directory=!!document.getElementById('restaurantGrid');
 const status=document.querySelector('[data-ae-location-status]');
 const rows=()=>typeof restaurants!=='undefined'&&Array.isArray(restaurants)?restaurants:[];
 function markStatus(message){statusMessage=message;if(status){status.textContent=message;status.hidden=!message;}}
 function renderState(){
   if(welcome)welcome.hidden=!!location||!!session(SKIP);
   if(skip)skip.hidden=!!location||!!session(SKIP);
   clearButtons.forEach(b=>b.hidden=!location);
 }
 function coordsOf(p){const lat=p?.lat,lng=p?.lng;return checked(lat,lng)?{lat,lng}:null;}
 function verified(p){return p?.accuracy==='verified'&&['owner_supplied','afghan_eats_field_survey'].includes(p.coordinate_provenance)&&!p.place_id?coordsOf(p):null;}
 const names=r=>[r?.name,r?.name_dari,...(Array.isArray(r?.aliases)?r.aliases:[])].map(norm).filter(Boolean);
 const phones=r=>[r?.phone,r?.phone2,...(Array.isArray(r?.phone_numbers)?r.phone_numbers:[]),...(Array.isArray(r?.phones)?r.phones:[])].map(phone).filter(x=>x.length===9);
 function nameMatch(r,m){return names(r).some(x=>m.names.includes(x))}
 function getCoordinate(r){
   const direct=verified(r?.location);
   if(direct&&inHerat(direct))return direct;
   const ids=[r?.id,r?.slug,r?.public_slug].filter(Boolean).map(String);
   const p=mapped.filter(x=>x.ids?.some(id=>ids.includes(id))||(x.kind==='osm'&&nameMatch(r,x)&&phones(r).some(v=>x.phones.includes(v))));
   if(!p.length)return null;
   // An exact unique name AND phone match (or verified ID match) is required.
   if(p.some(x=>x.kind==='osm'&&rows().filter(y=>nameMatch(y,x)&&phones(y).some(v=>x.phones.includes(v))).length!==1))return null;
   if(p.some(x=>x.point.lat!==p[0].point.lat||x.point.lng!==p[0].point.lng))return null;
   return p[0].point;
 }
 function distance(r){
   if(!inHerat(location)||!usableAccuracy(location))return null;
   const p=getCoordinate(r);if(!p)return null;
   const rad=x=>x*Math.PI/180,dl=rad(p.lat-location.lat),dn=rad(p.lng-location.lng);
   const a=Math.sin(dl/2)**2+Math.cos(rad(location.lat))*Math.cos(rad(p.lat))*Math.sin(dn/2)**2;
   return 6371*2*Math.asin(Math.min(1,Math.sqrt(a)));
 }
 window.aeNearbyDistance=distance;
 function setSort(active){
   const select=document.getElementById('sort');
   const option=select?.querySelector('option[value=distance]');if(!option)return;
   option.disabled=!active;
   option.dataset.en=active?'Nearby mapped':'Distance — Coming soon';option.dataset.fa=active?'موقعیت‌های نزدیک':'فاصله — به‌زودی';
   option.textContent=copy(option.dataset.en,option.dataset.fa);
   if(active)select.value='distance';else if(select.value==='distance')select.value='recommended';
 }
 function rerender(){if(!directory)return;if(typeof advancedRestaurantSearch==='function')advancedRestaurantSearch();else if(typeof renderRestaurantList==='function')renderRestaurantList();}
 function reportLocation(){
   if(!location)return;renderState();
   if(!usableAccuracy(location)){setSort(false);markStatus(copy('Location is too approximate for nearby ranking. Browse all or choose an area manually.','موقعیت برای مرتب‌سازی نزدیک‌ترین‌ها دقیق نیست. همه را ببینید یا ساحه را دستی انتخاب کنید.'));rerender();return;}
   if(!inHerat(location)){setSort(false);markStatus(copy('You are outside our currently listed Herat area. Browse menus or choose an area manually.','موقعیت شما بیرون از ساحهٔ فعلی هرات است. منوها را ببینید یا ساحه را دستی انتخاب کنید.'));return;}
   if(!directory){markStatus(copy('Location selected. Browse restaurants near you.','موقعیت انتخاب شد؛ رستورانت‌ها را ببینید.'));return;}
   const n=rows().filter(r=>distance(r)!=null).length;
   setSort(n>0);
   if(n>0){
     const count=new Intl.NumberFormat(copy('en','fa-AF')).format(n);
     markStatus(copy(count+' mapped restaurant locations first; other listings remain. Approximate distance, not delivery coverage.',''+count+' موقعیت ثبت‌شده در اول؛ سایر رستورانت‌ها هم موجودند. فاصله تقریبی، نه محدودهٔ ارسال.'));
     if(status){const link=document.createElement('a');link.href='https://www.openstreetmap.org/copyright';link.textContent=copy(' © OpenStreetMap contributors',' © مشارکت‌کنندگان OpenStreetMap');link.rel='noopener noreferrer';link.target='_blank';status.append(link);}
   }else markStatus(copy('Your location is selected; restaurant coordinates are not yet confirmed. Browse all or choose an area.','موقعیت شما انتخاب شد؛ موقعیت رستورانت‌ها هنوز تأیید نشده است. همه را ببینید یا ساحه را انتخاب کنید.'));
   rerender();
 }
 async function loadLocations(){
   if(loading)return loading;
   const source='https://afghaneats-api.onrender.com/api/trpc/restaurantDiscoveryAgent.osmSources';
   loading=Promise.allSettled(['/data/fallback-restaurants.json','/data/public-herat-directory.json',source].map(async url=>{
     const response=await fetch(url);if(!response.ok)throw Error('location catalog unavailable');return response.json();
   })).then(results=>{
     mapped=[];for(const result of results.slice(0,2)){if(result.status!=='fulfilled'||!Array.isArray(result.value))continue;
       for(const entry of result.value){const r=entry.restaurant||entry,p=verified(r.location);if(p&&inHerat(p))mapped.push({ids:[r.id,r.slug,r.public_slug].filter(Boolean).map(String),point:p,kind:'verified'});}
     }
     const osm=results[2].status==='fulfilled'?results[2].value?.result?.data?.json:null;
     if(osm?.license==='https://opendatacommons.org/licenses/odbl/1-0/'&&Array.isArray(osm.data)){
       for(const rec of osm.data){const d=rec.independent_data,p=coordsOf(d);if(!p||!inHerat(p)||!/^osm:(node|way|relation):\d+$/.test(String(rec.source_key||''))||!/^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/.test(String(rec.source_url||'')))continue;
         const ns=[d.name,d.nameDari].map(norm).filter(Boolean),ps=[phone(d.phone)].filter(x=>x.length===9);
         if(ns.length&&ps.length)mapped.push({names:ns,phones:ps,point:p,kind:'osm'});
       }
     }
   }).finally(()=>{loading=null;});return loading;
 }
 function clear({hide=false}={}){
   requestSerial++;useButtons.forEach(b=>b.disabled=false);location=null;session(KEY,null);session(SKIP,'1');renderState();setSort(false);
   if(hide)markStatus('');else markStatus(copy('Location cleared. Browse all restaurants or choose an area.','موقعیت حذف شد. همهٔ رستورانت‌ها یا ساحه را انتخاب کنید.'));
   rerender();
 }
 function request(){
   if(!navigator.geolocation){markStatus(copy('Location is unavailable. Choose an area manually.','موقعیت دستگاه در دسترس نیست؛ ساحه را دستی انتخاب کنید.'));return;}
   const serial=++requestSerial;useButtons.forEach(b=>b.disabled=true);
   markStatus(copy('Waiting for your permission…','منتظر اجازهٔ شما…'));
   navigator.geolocation.getCurrentPosition(async pos=>{
     if(serial!==requestSerial)return;
     useButtons.forEach(b=>b.disabled=false);const lat=pos?.coords?.latitude,lng=pos?.coords?.longitude;
     if(!checked(lat,lng)){markStatus(copy('Location unavailable. Choose an area manually.','موقعیت در دسترس نیست؛ ساحه را دستی انتخاب کنید.'));return;}
     // Coarse tab-only position for browsing (about 100m), never a checkout address.
     const accuracy=pos?.coords?.accuracy;
     location={lat:Math.round(lat*1000)/1000,lng:Math.round(lng*1000)/1000,accuracyM:Number.isFinite(accuracy)&&accuracy>=0?Math.ceil(accuracy/100)*100:null};
     session(KEY,JSON.stringify(location));session(SKIP,'1');
     if(typeof window.aeClearBrowseArea==='function')window.aeClearBrowseArea();
     renderState();
     if(directory&&inHerat(location)&&usableAccuracy(location))await loadLocations();
     if(serial===requestSerial)reportLocation();
   },()=>{
     if(serial!==requestSerial)return;useButtons.forEach(b=>b.disabled=false);
     session(SKIP,'1');renderState();markStatus(copy('Location was not shared. Choose an area, or browse all restaurants.','موقعیت شریک نشد؛ ساحه را دستی انتخاب کنید یا همه را ببینید.'));
   },{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
 }
 useButtons.forEach(b=>b.addEventListener('click',request));
 clearButtons.forEach(b=>b.addEventListener('click',()=>clear()));
 skip?.addEventListener('click',()=>clear({hide:true}));
 for(const id of ['aeHomeAreaForm','aeLocationBrowseForm'])document.getElementById(id)?.addEventListener('submit',()=>clear({hide:true}),{capture:true});
 document.getElementById('aeClearLocationBrowseArea')?.addEventListener('click',()=>clear({hide:true}),{capture:true});
 const explicitArea=new URL(locationHref()).searchParams.get('area');
 function locationHref(){return window.location.href;}
 if(explicitArea&&location){location=null;session(KEY,null);}
 renderState();
 if(location){if(directory&&inHerat(location)&&usableAccuracy(location)){loadLocations().then(()=>{reportLocation();let tries=0;const timer=setInterval(()=>{if(!location||++tries>30){clearInterval(timer);return;}if(rows().length){clearInterval(timer);reportLocation();}},250);});}else reportLocation();}
 // Asynchronously loaded catalog can arrive after the location source.
 window.addEventListener('ae:restaurantsrefreshed',()=>{if(location&&directory)reportLocation();});
 window.addEventListener('ae:catalog-rendered',()=>{if(location&&directory&&rows().length)reportLocation();});
 document.addEventListener('ae:restaurantsready',()=>{if(location&&directory)reportLocation();});
})();
