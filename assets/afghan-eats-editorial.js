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
