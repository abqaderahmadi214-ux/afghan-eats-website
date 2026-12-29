(() => {
  const link=document.getElementById('restaurantPosAccess');
  if(!link)return;
  // Never expose the entry based solely on a client-stored role.
  async function check(){
    link.classList.add('hidden');
    if(document.getElementById('ownerDashboard')?.classList.contains('hidden')) return;
    try{const actor=await portalQuery('posStaffAuth.whoami');if(actor?.role==='owner')link.classList.remove('hidden');}catch{}
  }
  const dashboard=document.getElementById('ownerDashboard');
  if(dashboard)new MutationObserver(check).observe(dashboard,{attributes:true,attributeFilter:['class']});
  check();
})();
