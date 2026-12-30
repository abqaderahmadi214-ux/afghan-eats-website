/* One-to-one scroll choreography using the original category photos. No timer
   hides content: requestAnimationFrame only draws when the motion is enabled. */
function createAfghanEatsOrbit(stage,trail,scope) {
  if(!stage||!trail)return;
  const department=scope==='departments';
  const button=stage.querySelector('.ae-motion-toggle'),targets=[...trail.querySelectorAll('a img')],cards=targets.map(t=>t.closest('a'));
  if(targets.length!==(department?7:8))return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const layer=document.createElement('div'); layer.className='ae-orbit-layer';layer.dataset.orbitScope=scope;layer.hidden=true;layer.setAttribute('aria-hidden','true');
  const sprites=targets.map((target,index)=>{const image=document.createElement('img');image.className='ae-orbit-flight';image.alt='';image.src=target.getAttribute('src');image.dataset.orbitIndex=String(index);if(department&&index!==0)image.classList.add('ae-department-flight-cutout');image.decoding='async';layer.append(image);return image});
  document.body.append(layer);
  let frame=0,ready=false,paused=false,boxes=null,launchAngle=null,angleBase=-Math.PI/2,baseTime=performance.now(),lastAngle=angleBase,dirty=true,started=false;
  const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
  const ease=n=>n*n*(3-2*n);
  // The reviewed motion is unchanged except for its gentler pace: 40% slower
  // angular speed, with a soft stop before the five-second automatic limit.
  const orbitDuration=4700,orbitTurns=.6;
  function orbitOffset(elapsed){
    const t=clamp(elapsed/orbitDuration);
    const r=clamp((t-.85)/.15);
    const travel=t<=.85?t:.85+.15*(r-r*r/2);
    return travel*orbitTurns*2*Math.PI;
  }

  const label=()=>{const fa=document.documentElement.lang==='fa';button.setAttribute('aria-pressed',String(paused));const l=paused?(fa?'ادامه حرکت':'Resume animation'):(fa?'توقف حرکت':'Pause animation');button.setAttribute('aria-label',l);button.title=l;button.querySelector('.ae-motion-symbol').textContent=l;};
  function rect(el){const b=el.getBoundingClientRect();return {x:b.left+scrollX,y:b.top+scrollY,w:b.width,h:b.height};}
  function measure(){const s=rect(stage),t=targets.map(rect),top=Math.min(...t.map(r=>r.y));const start=department?Math.max(0,s.y-100):Math.max(0,Math.min(50,s.y-100));const end=Math.max(start+160,top-Math.min(215,innerHeight*.28));boxes={s,t,start,end};dirty=false;}
  function setDocked(i,yes){
    const target=targets[i],card=cards[i];
    if(yes){if(target.dataset.aeOrbitDocked!=='true')target.dataset.aeOrbitDocked='true';if(card.dataset.aeOrbitCardDocked!=='true')card.dataset.aeOrbitCardDocked='true';}
    else{delete target.dataset.aeOrbitDocked;delete card.dataset.aeOrbitCardDocked;}
  }
  function showStatic(){cancelAnimationFrame(frame);frame=0;layer.hidden=true;delete trail.dataset.aeOrbitActive;targets.forEach((target,i)=>setDocked(i,false));stage.dataset.aeMotion=paused?'paused':'static';launchAngle=null;started=false;label();}
  function start(){if(!ready||paused||reduced.matches||document.hidden){showStatic();return;}if(!frame){dirty=true;frame=requestAnimationFrame(draw);}}
  function draw(now){
    frame=0;if(!ready||paused||reduced.matches||document.hidden){showStatic();return;}
    if(dirty||!boxes)measure();const {s,t,start,end}=boxes;
    if(department&&s.y>scrollY+innerHeight+30){showStatic();return;}
    const p=clamp((scrollY-start)/Math.max(1,end-start));
    // A single short automatic rotation is enough for the introduction.
    // It stops within five seconds instead of requiring a visible play icon.
    if(!started){baseTime=now;started=true;}
    if(p===0){if(launchAngle!==null){angleBase=launchAngle;baseTime=now;launchAngle=null;}lastAngle=angleBase+orbitOffset(now-baseTime);}
    else if(launchAngle===null){launchAngle=lastAngle;}
    const angle=p===0?lastAngle:launchAngle;
    // At destination, reveal independently loaded original images, no flash
    // or duplicate motion layer. Reverse scrolling animates back naturally.
    if(p>=.999){targets.forEach((target,i)=>setDocked(i,true));layer.hidden=true;delete trail.dataset.aeOrbitActive;stage.dataset.aeMotion='landed';return;}
    layer.hidden=false;trail.dataset.aeOrbitActive='true';stage.dataset.aeMotion=p>0?'flight':'running';
    const orbitSize=Math.min(118,s.w*.215,s.h*.27),rx=s.w*.355,ry=s.h*.335;
    for(let i=0;i<sprites.length;i++){
      const target=t[i],a=angle+i*2*Math.PI/sprites.length;
      const origin={x:s.x+s.w*.5+Math.cos(a)*rx,y:s.y+s.h*.5+Math.sin(a)*ry};
      const dest={x:target.x+target.w*.5,y:target.y+target.h*.5};
      // A category remains genuinely empty until its own food arrives.
      // Keep exactly one visible image per category, even during reverse scroll.
      const delay=i*.024,finish=.9+i*(.1/(sprites.length-1));
      const local=clamp((p-delay)/(finish-delay)),progress=ease(local);
      const el=sprites[i],docked=local>=.999;
      if(docked){setDocked(i,true);el.hidden=true;continue;}
      setDocked(i,false);el.hidden=false;
      const horizontal=ease(clamp(local/.78)),arc=Math.sin(Math.PI*progress);
      const x=origin.x+(dest.x-origin.x)*horizontal+Math.sin(a)*8*arc-scrollX,
        y=origin.y+(dest.y-origin.y)*progress-Math.min(32,s.h*.08)*arc-scrollY;
      // Plates fan out early, then approach the matching tile at full size.
      const sizeProgress=progress*progress;
      const w=orbitSize*(1-.18*arc)+(target.w-orbitSize)*sizeProgress,
        h=orbitSize*(1-.18*arc)+(target.h-orbitSize)*sizeProgress;
      if(department){
        // Keep transparent product cutouts natural, even when a destination
        // has a different aspect ratio. Contain, never stretch.
        el.style.width=`${w}px`;el.style.height=`${h}px`;el.style.transform=`translate3d(${x-w/2}px,${y-h/2}px,0)`;
      }else el.style.transform=`translate3d(${x-50}px,${y-50}px,0) scale(${w/100},${h/100})`;
      // Keep the approved orbit's isolated plate silhouette for the ENTIRE
      // journey; never expand the crop into a rectangular photo background.
      el.style.opacity='1';
    }
    // Between scroll events after rotation is frozen, do not waste a frame.
    if(p===0&&now-baseTime<orbitDuration)frame=requestAnimationFrame(draw);
  }
  function change(){dirty=true;start();}
  button.addEventListener('click',()=>{paused=!paused;label();if(paused)showStatic();else start();});
  // Keyboard navigation never focuses an invisible card: the moment a
  // category gets focus, reveal the grid and stop decorative motion.
  trail.addEventListener('focusin',()=>{if(trail.dataset.aeOrbitActive==='true'){paused=true;showStatic();}});
  addEventListener('scroll',change,{passive:true});addEventListener('resize',change,{passive:true});
  document.addEventListener('visibilitychange',()=>document.hidden?showStatic():start());
  reduced.addEventListener?.('change',()=>reduced.matches?showStatic():start());
  new MutationObserver(()=>{label();change()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang','dir']});
  if('ResizeObserver' in window){const obs=new ResizeObserver(change);obs.observe(stage);obs.observe(trail);}
  // Keep the original cards visible until all eight images have decoded.
  Promise.all(sprites.map(i=>i.decode())).then(()=>{ready=true;label();start();}).catch(showStatic);
  label();
}
createAfghanEatsOrbit(document.querySelector('.ae-food-orbit-stage'),document.querySelector('.dish-trail'),'food');
createAfghanEatsOrbit(document.querySelector('.ae-department-orbit-stage'),document.querySelector('.ae-home-department-nav'),'departments');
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
