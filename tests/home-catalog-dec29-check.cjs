const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const homeMarkup='<div class="ae-loading-card"></div>';
const payload=(rows)=>({result:{data:{json:rows}}});
const makeGrid=()=>({innerHTML:homeMarkup, attrs:new Map([['aria-busy','true']]), getAttribute(k){return this.attrs.get(k)??null;},setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);}});
const deferred=()=>{let resolve,reject;const p=new Promise((r,j)=>{resolve=r;reject=j;});return {p,resolve,reject}};
function harness(files, options={}) {
  const grid=makeGrid(),events=new Map(),markers=[];
  const locale=options.locale||'en', showHome=options.home!==false;
  const current={available:false,keys:new Map([['ae_lang',locale]])};
  const storage={getItem:k=>current.keys.get(k)||null,setItem(k,v){current.keys.set(k,v);},removeItem(k){current.keys.delete(k);}};
  const lookup=s=>showHome&&!options.compactHome&&s==='#homeRestaurants'?grid:(!showHome&&s==='#restaurantGrid'?grid:null);
  const document={addEventListener(k,v){const a=events.get(k)||[];a.push(v);events.set(k,a)},getElementById:k=>lookup('#'+k),querySelector:lookup,querySelectorAll:()=>[],documentElement:{},body:{classList:{toggle(){},contains(){return false;}}}};
  const window={addEventListener(){},dispatchEvent(e){markers.push({type:e.type,detail:e.detail});},AFGHAN_EATS_CONFIG:{}};
  const scope=vm.createContext({document,window,location:new URL('https://afghaneats.net'+(showHome?'/':'/restaurants')),localStorage:storage,sessionStorage:storage,navigator:{onLine:true},URL,URLSearchParams,Event:class{constructor(type){this.type=type;}},CustomEvent:class{constructor(type,{detail}={}){this.type=type;this.detail=detail;}},setTimeout,clearTimeout,console:{warn(){}}});
  vm.runInContext(files.app,scope,{filename:'assets/app.js'});
  Object.assign(scope,{fixtures:options.fixtures||{},rpc:options.rpc||(()=>Promise.resolve([]))});
  vm.runInContext('trpcQuery=rpc;loadRestaurantSeeds=async()=>fixtures.seeds||[];loadRestaurantResearch=async()=>{restaurantResearchEntries=fixtures.research||[];return restaurantResearchEntries};hydrateDeliveryContext=async()=>null;',scope);
  vm.runInContext(files.preview,scope,{filename:'assets/menu-preview.js'});
  return {window,grid,markers,render:()=>vm.runInContext('renderRestaurantSurfaces()',scope),catalog:()=>vm.runInContext('restaurants',scope),boot:()=>Promise.all((events.get('DOMContentLoaded')||[]).map(fn=>fn())),retry:()=>vm.runInContext('refreshLiveRestaurants()',scope),state:()=>window.aeHomeRestaurantCatalogState};
}
const pairs=[
  {id:'shah-restaurant-herat',name:'Shah Restaurant Herat',name_dari:'رستورانت شاه',status:'active',is_verified_listing:true,public_menu_item_count:7},
  {id:'char-fasl-food-complex',name:'Char Fasl Food Complex',name_dari:'چهار فصل',status:'active',public_menu_item_count:7},
  {id:'bad-rejected',name:'Not public Alpha',status:'active',partner_application_status:'rejected',public_menu_item_count:7},
  {id:'bad-archived',name:'Not public Beta',status:'archived',public_menu_item_count:7},
  {id:'bad-zero',name:'Not public Gamma',status:'active',public_menu_item_count:0},
  {id:'bad-dummy',name:'Dummy Bubble',status:'active',public_menu_item_count:1},
  {id:'bad-preview',name:'Arghawan Restaurant',status:'active',public_menu_item_count:12},
];
const seeds=[
  {restaurant:{id:'safe-directory',name:'Public Kitchen',name_dari:'آشپزخانه عمومی',listing_mode:'directory'},items:[{id:'menu1',name:'Kebab',price:120}]},
  {restaurant:{id:'bad-seed-a',name:'Not public Alpha',listing_mode:'directory'},items:[{id:'menu2',name:'Not public item',price:22}]},
  {restaurant:{id:'bad-seed-b',name:'Not public Beta',listing_mode:'directory'},items:[{id:'menu3',name:'Not public item',price:22}]},
  {restaurant:{id:'bad-zero-menu',name:'Missing Menu Kitchen',listing_mode:'directory'},items:[]},
];
const previews=[{id:'char-fasl-food-complex',menu_item_count:7}];
const fixture=(live=pairs,p=previews)=>path=>Promise.resolve(path==='restaurants.list'?live:p);
async function run(files,liveFixtures) {
  for (const locale of ['en','fa']){
    const live=deferred(),preview=deferred();
    const h=harness(files,{locale,fixtures:{seeds},rpc:path=>path==='restaurants.list'?live.p:preview.p});
    h.render();const pending=h.boot();h.render();
    assert.equal(h.grid.getAttribute('aria-busy'),'true');assert.equal(h.grid.innerHTML,homeMarkup);
    await new Promise(r=>setTimeout(r,1850));h.render();
    assert.equal(h.state(),'loading');assert.equal(h.grid.innerHTML,homeMarkup);
    live.resolve(pairs);preview.resolve(previews);await pending;
    assert.equal(h.state(),'ready');assert.equal(h.grid.getAttribute('aria-busy'),null);
    assert.match(h.grid.innerHTML, locale==='fa'?/رستورانت شاه/:/Shah Restaurant Herat/);
    assert.match(h.grid.innerHTML, locale==='fa'?/هنوز تأیید نشده است/:/ordering not yet confirmed/);
    assert.match(h.grid.innerHTML, locale==='fa'?/آشپزخانه عمومی/:/Public Kitchen/);
    assert.doesNotMatch(h.grid.innerHTML,/Not public|Dummy Bubble|Arghawan|Missing Menu Kitchen/);
    assert.doesNotMatch(h.grid.innerHTML,/Add to basket|ثبت سفارش|Free delivery/);
    assert.equal(h.markers.filter(e=>e.type==='ae:restaurantsrefreshed').length,1);
    assert(h.markers.some(e=>e.type==='ae:catalog-rendered'),'nearby ranking receives catalog-ready notification');

    let fail=true;
    const retry=harness(files,{locale,rpc:(route)=>fail?Promise.reject(Error('fixture network failure')):fixture()(route)});
    await retry.boot();
    assert.equal(retry.state(),'error');
    assert.match(retry.grid.innerHTML,locale==='fa'?/بارگیری نشد/:/couldn’t be loaded/);
    assert.doesNotMatch(retry.grid.innerHTML,locale==='fa'?/در حال حاضر منوی/:/No restaurant menus/);
    assert.match(retry.grid.innerHTML,/refreshLiveRestaurants/);
    fail=false;
    await retry.retry();assert.equal(retry.state(),'ready');
    assert.match(retry.grid.innerHTML,/shah-restaurant-herat/);

    const empty=harness(files,{locale,rpc:fixture([],[])});
    await empty.boot();assert.equal(empty.state(),'ready');
    assert.match(empty.grid.innerHTML,locale==='fa'?/در حال حاضر منوی/:/No restaurant menus/);
    assert.doesNotMatch(empty.grid.innerHTML,/refreshLiveRestaurants/);
  }
  // The new homepage intentionally has no featured grid. Test the actual
  // compact markup and its shared catalog, while preserving all legacy-grid
  // error, retry, and eligibility checks above.
  const actualHome=fs.readFileSync('index.html','utf8');
  assert.doesNotMatch(actualHome,/id="homeRestaurants"/);
  assert.match(actualHome,/<a[^>]*id="aeAllRestaurants"[^>]*href="\/restaurants"/);
  const compact=harness(files,{compactHome:true,fixtures:{seeds},rpc:fixture()});
  await compact.boot();
  assert.equal(compact.state(),undefined,'no legacy home grid state is created');
  assert.equal(compact.grid.innerHTML,homeMarkup,'removed grid is not rendered');
  assert(compact.markers.some(e=>e.type==='ae:catalog-rendered'));
  const list=harness(files,{home:false,fixtures:{seeds},rpc:fixture()});
  await list.boot();assert.deepEqual([...compact.catalog()].map(r=>r.id).sort(),[...list.catalog()].map(r=>r.id).sort());assert.match(list.grid.innerHTML,/shah-restaurant-herat/);assert.doesNotMatch(list.grid.innerHTML,/Not public/);
  if(liveFixtures){
    const {live,preview,seeds,research}=liveFixtures;
    const home=harness(files,{fixtures:{seeds,research},rpc:fixture(live,preview)});
    const list=harness(files,{home:false,fixtures:{seeds,research},rpc:fixture(live,preview)});
    await Promise.all([home.boot(),list.boot()]);
    assert.deepEqual([...home.catalog()].map(r=>r.id).sort(),[...list.catalog()].map(r=>r.id).sort());
    const n=[...home.catalog()].filter(r=>!/\b(?:test|demo|sample|dummy|qa)\b/i.test(r.name)).length;
    const m=(home.grid.innerHTML.match(/<article class="restaurant-card/g)||[]).length;
    assert.equal(n,23);assert.equal(m,6);
    console.log('Public current-response replay: '+n+' shared eligible listings, '+m+' legacy-grid fixture cards');
  }
  console.log('PASS classic scripts + DOMContentLoaded, 1850ms delayed, bilingual success/error/empty, retry, hidden/archived/zero/dummy suppression, no-order labels, listing parity');
}
module.exports=run;
if(require.main===module)run({app:fs.readFileSync('assets/app.js','utf8'),preview:fs.readFileSync('assets/menu-preview.js','utf8')}).catch(e=>{console.error(e);process.exitCode=1;});
