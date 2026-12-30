/* One-to-one scroll choreography using the original category photos. No timer
   hides content: requestAnimationFrame only draws when the motion is enabled. */
(() => {
  const stage=document.querySelector('.ae-orbit-stage'),trail=document.querySelector('.dish-trail');
  if(!stage||!trail)return;
  const button=stage.querySelector('.ae-motion-toggle'),targets=[...trail.querySelectorAll('a img')];
  if(targets.length!==8)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const layer=document.createElement('div'); layer.className='ae-orbit-layer';layer.hidden=true;layer.setAttribute('aria-hidden','true');
  const sprites=targets.map((target,index)=>{const image=document.createElement('img');image.className='ae-orbit-flight';image.alt='';image.src=target.getAttribute('src');image.dataset.orbitIndex=String(index);image.decoding='async';layer.append(image);return image});
  document.body.append(layer);
  let frame=0,ready=false,paused=false,boxes=null,launchAngle=null,angleBase=-Math.PI/2,baseTime=performance.now(),lastAngle=angleBase,dirty=true;
  const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
  const ease=n=>n*n*(3-2*n);
  const label=()=>{const fa=document.documentElement.lang==='fa';button.setAttribute('aria-pressed',String(paused));const l=paused?(fa?'ادامه حرکت':'Resume animation'):(fa?'توقف حرکت':'Pause animation');button.setAttribute('aria-label',l);button.title=l;button.querySelector('.ae-motion-symbol').textContent=paused?'▶':'Ⅱ';};
  function rect(el){const b=el.getBoundingClientRect();return {x:b.left+scrollX,y:b.top+scrollY,w:b.width,h:b.height};}
  function measure(){const s=rect(stage),t=targets.map(rect),top=Math.min(...t.map(r=>r.y));boxes={s,t,start:Math.max(0,Math.min(50,s.y-100)),end:Math.max(180,top-Math.min(215,innerHeight*.28))};dirty=false;}
  function showStatic(){cancelAnimationFrame(frame);frame=0;layer.hidden=true;delete document.body.dataset.aeOrbitActive;document.body.style.removeProperty('--ae-orbit-dock-opacity');stage.dataset.aeMotion=paused?'paused':'static';launchAngle=null;label();}
  function start(){if(!ready||paused||reduced.matches||document.hidden){showStatic();return;}if(!frame){dirty=true;frame=requestAnimationFrame(draw);}}
  function draw(now){
    frame=0;if(!ready||paused||reduced.matches||document.hidden){showStatic();return;}
    if(dirty||!boxes)measure();const {s,t,start,end}=boxes;
    const p=clamp((scrollY-start)/Math.max(1,end-start));
    if(p===0){if(launchAngle!==null){angleBase=launchAngle;baseTime=now;launchAngle=null;}lastAngle=angleBase+(now-baseTime)*2*Math.PI/14500;}
    else if(launchAngle===null){launchAngle=lastAngle;}
    const angle=p===0?lastAngle:launchAngle;
    // At destination, reveal independently loaded original images, no flash
    // or duplicate motion layer. Reverse scrolling animates back naturally.
    if(p>=.999){layer.hidden=true;delete document.body.dataset.aeOrbitActive;document.body.style.removeProperty('--ae-orbit-dock-opacity');stage.dataset.aeMotion='landed';return;}
    layer.hidden=false;document.body.dataset.aeOrbitActive='true';stage.dataset.aeMotion=p>0?'flight':'running';
    document.body.style.setProperty('--ae-orbit-dock-opacity',String(.15+ease(clamp((p-.87)/.13))*.85));
    const orbitSize=Math.min(118,s.w*.215,s.h*.27),rx=s.w*.355,ry=s.h*.335;
    for(let i=0;i<sprites.length;i++){
      const target=t[i],a=angle+i*Math.PI/4;
      const origin={x:s.x+s.w*.5+Math.cos(a)*rx,y:s.y+s.h*.5+Math.sin(a)*ry};
      const dest={x:target.x+target.w*.5,y:target.y+target.h*.5};
      const local=clamp((p-i*.035)/(1-i*.035)),progress=ease(local);
      const horizontal=ease(clamp(local/.78)),arc=Math.sin(Math.PI*progress);
      const x=origin.x+(dest.x-origin.x)*horizontal+Math.sin(a)*8*arc-scrollX,
        y=origin.y+(dest.y-origin.y)*progress-Math.min(32,s.h*.08)*arc-scrollY;
      // Plates fan out early, then approach the matching tile at full size.
      const sizeProgress=progress*progress;
      const w=orbitSize*(1-.18*arc)+(target.w-orbitSize)*sizeProgress,
        h=orbitSize*(1-.18*arc)+(target.h-orbitSize)*sizeProgress;
      const el=sprites[i];el.style.transform=`translate3d(${x-50}px,${y-50}px,0) scale(${w/100},${h/100})`;
      // From isolated plate silhouette to the card's natural photographic crop.
      el.style.clipPath=`inset(0 round ${50-42*progress}%)`;
      el.style.opacity=String(1-ease(clamp((p-.94)/.06)));el.style.filter=p>.85?'none':'drop-shadow(0 5px 7px #684a2725)';
    }
    // Between scroll events after rotation is frozen, do not waste a frame.
    if(p===0)frame=requestAnimationFrame(draw);
  }
  function change(){dirty=true;start();}
  button.addEventListener('click',()=>{paused=!paused;label();if(paused)showStatic();else start();});
  addEventListener('scroll',change,{passive:true});addEventListener('resize',change,{passive:true});
  document.addEventListener('visibilitychange',()=>document.hidden?showStatic():start());
  reduced.addEventListener?.('change',()=>reduced.matches?showStatic():start());
  new MutationObserver(()=>{label();change()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang','dir']});
  if('ResizeObserver' in window){const obs=new ResizeObserver(change);obs.observe(stage);obs.observe(trail);}
  // Keep the original cards visible until all eight images have decoded.
  Promise.all(sprites.map(i=>i.decode())).then(()=>{ready=true;label();start();}).catch(showStatic);
  label();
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
