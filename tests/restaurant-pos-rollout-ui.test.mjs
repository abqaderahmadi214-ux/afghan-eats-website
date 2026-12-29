import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync(new URL('../admin-control-center/assets/control-center.js',import.meta.url),'utf8');
const owner=fs.readFileSync(new URL('../owner.html',import.meta.url),'utf8');
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const functionSource=js.slice(js.indexOf('function renderRestaurantPosRollout('),js.indexOf('function restaurantTable('));
const render=vm.runInNewContext(functionSource+';renderRestaurantPosRollout',{esc,attr:esc,number:Number});
test('existing owner sections and presentation script are retained',()=>{
 for(const id of ['ownerOverviewPanel','ownerOrdersPanel','ownerMenuPanel','ownerStorePanel','ownerToolsPanel'])assert.match(owner,new RegExp('data-owner-panel="'+id+'"'));
 assert.match(owner,/assets\/owner-workspace\.js/);
 assert.ok(fs.existsSync(new URL('../assets/owner-workspace.js',import.meta.url)));
 assert.match(owner,/id="restaurantPosAccess" class="owner-nav-item hidden"/);
});
test('restaurant rollout lists exact tenant and disables enabling until approved owner',()=>{
 const html=render([{id:'shah-restaurant-herat',slug:'shah-restaurant-herat',name:'Shah <restaurant>',has_active_owner:false,pos_mode:'disabled',open_checks:0}]);
 assert.match(html,/Shah &lt;restaurant&gt;/);assert.match(html,/data-pos-tenant="shah-restaurant-herat"/);assert.match(html,/value="enabled"\s+disabled/);
 const enabled=render([{id:'tenant-b',name:'Tenant B',has_active_owner:true,pos_mode:'enabled',structured_dispatch_enabled:true}]);
 assert.match(enabled,/value="enabled" selected/);assert.match(enabled,/data-pos-dispatch checked/);assert.match(enabled,/Public marketplace|public marketplace/);
 assert.match(render(null),/Existing owner operations continue independently/);
});
test('rollout action requires explicit full-admin authorization, active owner, reason and confirm',async()=>{
 const b=js.indexOf("  if (type === 'pos-rollout-save')");
 const e=js.indexOf("  if (type === 'restaurant-view')",b);
 const body=js.slice(b,e);
 const calls=[];let role=true,owner=true,reason='test activation',confirm;
 const row={dataset:{posTenant:'shah'},querySelector(sel){return sel==='[data-pos-mode]'?{value:'enabled'}:sel==='[data-pos-dispatch]'?{checked:true}:{value:reason}}};
 const ctx={isFullAdmin:()=>role,state:{cache:{posRolloutTenants:[{id:'shah',name:'Shah',has_active_owner:true}]}},target:{closest:()=>row},id:'shah',type:'pos-rollout-save',toast:()=>{},openConfirm:(title,text,cb)=>{confirm=cb},mutate:(path,input)=>calls.push({path,input}),renderView:()=>{}};
 const invoke=()=>vm.runInNewContext('(async()=>{'+body+'})()',ctx);
 role=false;await invoke();assert.equal(confirm,undefined);
 role=true;ctx.state.cache.posRolloutTenants[0].has_active_owner=false;await invoke();assert.equal(confirm,undefined);
 ctx.state.cache.posRolloutTenants[0].has_active_owner=true;reason='x';await invoke();assert.equal(confirm,undefined);
 reason='test activation';await invoke();assert.equal(calls.length,0);assert.equal(typeof confirm,'function');
 await confirm();assert.equal(calls.length,1);assert.equal(calls[0].path,'posRolloutAdmin.set');assert.equal(calls[0].input.restaurantId,'shah');assert.equal(calls[0].input.posMode,'enabled');assert.equal(calls[0].input.structuredDispatchEnabled,true);
});
