/* The stage is decorative: pause when hidden, stopped by the user, or reduced motion. */
(() => {
 const stage=document.querySelector('.ae-editorial-stage');
 if(!stage)return;
 const button=stage.querySelector('.ae-motion-toggle');
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let userPaused=false,visible=true;
 const update=()=>{
   const paused=userPaused||motion.matches,fa=document.documentElement.lang==='fa';
   stage.dataset.aeMotion=paused?'paused':(!visible||document.hidden?'offscreen':'running');
   button.setAttribute('aria-pressed',String(userPaused));
   const label=userPaused?(fa?'ادامه حرکت':'Resume animation'):(fa?'توقف حرکت':'Pause animation');
   button.setAttribute('aria-label',label);button.title=label;
   button.querySelector('.ae-motion-symbol').textContent=userPaused?'▶':'Ⅱ';
 };
 button.addEventListener('click',()=>{userPaused=!userPaused;update()});
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;update()},{threshold:.05}).observe(stage);
 document.addEventListener('visibilitychange',update);
 motion.addEventListener?.('change',update);
 new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 update();
})();

/* Never enlarge a tiny thumbnail into a fake venue photograph. If an approved
   restaurant mark exists, use that real logo on the verified brand palette.
   Preserve genuine larger covers and the restaurant page's own photo handling. */
(() => {
 const grid=document.getElementById('homeRestaurants');if(!grid)return;
 let brands=null;
 const validLogo=/^\/assets\/restaurant-logos\/menu-brands\/[a-z0-9-]+\.png$/;
 const sync=async photo=>{
  if(!(photo instanceof HTMLImageElement)||!photo.matches('img[data-restaurant-photo]')||!photo.complete||!photo.naturalWidth||photo.hidden)return;
  const host=photo.parentElement,link=host?.closest('a.restaurant-card-link');if(!host||!link)return;
  const tiny=photo.naturalWidth<220||photo.naturalHeight<120;
  if(!tiny){host.querySelector('.ae-editorial-verified-logo')?.remove();host.classList.remove('ae-editorial-logo-mode');return;}
  if(!brands)return;
  const id=new URL(link.href,location.href).searchParams.get('id');const brand=brands[id]||Object.values(brands).find(b=>b.aliases?.includes(id));
  if(!brand||brand.status!=='profile-match'||!validLogo.test(brand.logo||'')||!Array.isArray(brand.colors)||brand.colors.length!==3||!brand.colors.every(c=>/^#[0-9a-f]{6}$/i.test(c)))return;
  if(host.querySelector('.ae-editorial-verified-logo'))return;
  const wrapper=document.createElement('span');wrapper.className='ae-editorial-verified-logo';
  wrapper.style.setProperty('--ae-profile-light',brand.colors[0]);wrapper.style.setProperty('--ae-profile-mid',brand.colors[1]);
  const logo=document.createElement('img');logo.alt='';logo.src=brand.logo;logo.decoding='async';logo.setAttribute('aria-hidden','true');
  const label=document.createElement('span'),en=document.createElement('span'),fa=document.createElement('span');
  label.className='ae-editorial-logo-caption';en.className='en-copy';en.textContent='Restaurant logo';fa.className='fa-copy';fa.textContent='لوگوی رستورانت';label.append(en,fa);wrapper.append(logo,label);
  try{await logo.decode()}catch{return}
  if(!photo.isConnected||photo.hidden||photo.naturalWidth>=220&&photo.naturalHeight>=120||host.querySelector('.ae-editorial-verified-logo'))return;
  host.append(wrapper);host.classList.add('ae-editorial-logo-mode');
 };
 const visit=()=>grid.querySelectorAll('img[data-restaurant-photo]').forEach(sync);
 grid.addEventListener('load',event=>sync(event.target),true);
 new MutationObserver(visit).observe(grid,{childList:true});
 fetch('/data/menu-item-images.json',{cache:'force-cache'}).then(r=>r.ok?r.json():null).then(m=>{brands=m?.brands||{};visit()}).catch(()=>{});
})();
