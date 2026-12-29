const WEBSITE="https://afghaneats.net";
const API="https://afghaneats-api.onrender.com/api/trpc/";
const trpc=async(key,input={})=>{const r=await fetch(API+key+"?input="+encodeURIComponent(JSON.stringify({json:input})),{signal:AbortSignal.timeout(16000)});if(!r.ok)throw Error(key+" status "+r.status);return (await r.json()).result.data.json;};
const getStatic=async(path)=>{const r=await fetch(WEBSITE+path,{signal:AbortSignal.timeout(16000)});if(!r.ok)throw Error(path+" status "+r.status);return r.json();};
const fold=(s)=>String(s||"").normalize("NFKC").toLowerCase().replace(/[\u061c\u200c-\u200f\u0640\u064b-\u065f\u0670]/g,'').replace(/ك/g,'ک').replace(/[يى]/g,'ی').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const rules={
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

const exclusions={
 chicken:[/\b(?:pizza|burger|sandwich|pasta|shawarma|doner)\b/,/(?:^| )(پیتزا|پیتزای|برگر|ساندویچ|پاستا|شاورما|شورمه|شرمه|دونر)(?: |$)/],
 drinks:[/\b(?:cake|desserts?|pizza|burger|sandwich|milk ice)\b/,/(?:^| )(کیک|دسر|پیتزا|برگر|ساندویچ|شیر یخ)(?: |$)/],
 rice:[/\b(?:pizza|burger|sandwich)\b/,/(?:^| )(پیتزا|پیتزای|برگر|ساندویچ)(?: |$)/],
 fries:[/\b(?:burger|sandwich|pizza)\b/,/(?:^| )(برگر|ساندویچ|پیتزا|پیتزای)(?: |$)/],
};
function report(row, items, source){
 const clean=items.filter(x=>x&&!x.archived_at&&!x.is_archived&&!x.archived&&!x.hidden&&!x.is_hidden&&!x.deleted_at&&!["archived","hidden","deleted","rejected"].includes(String(x.status??"").trim().toLowerCase()));
 const evidence={};
 for(const [k,rx] of Object.entries(rules)){
  const matches=clean.filter(x=>!((exclusions[k]||[]).some(p=>p.test(fold(x.name))||p.test(fold(x.name_dari))))&&rx.some(p=>p.test(fold(x.name))||p.test(fold(x.name_dari))));
  if(matches.length)evidence[k]={count:matches.length,samples:matches.slice(0,2).map(i=>[i.name,i.name_dari].filter(Boolean).join(' | '))};
 }
 return {id:row.id,name:row.name,source,items:clean.length,evidence};
}
(async()=>{
 const [list,previews,directory]=await Promise.all([trpc("restaurants.list"),trpc("restaurants.listBrowsePreviews"),getStatic("/data/public-herat-directory.json")]);
 const previewIds=new Set(previews.filter(x=>x.menu_item_count>0).map(x=>x.id));
 const exact=[];
 for(let i=0;i<list.length;i+=3)exact.push(...await Promise.all(list.slice(i,i+3).map(async row=>{const endpoint=previewIds.has(row.id)?"restaurants.getBrowseMenu":"restaurants.getMenu";try{const d=await trpc(endpoint,{restaurantId:row.id});if(!Array.isArray(d?.items))throw Error("Invalid menu");return report(row,d.items,endpoint);}catch(e){return {id:row.id,name:row.name,source:endpoint,error:e.message};}})));
 const named=new Set(list.map(x=>String(x.name||"").trim().toLowerCase()));
 for(const d of directory)if(d.restaurant?.listing_mode==="directory"&&Array.isArray(d.items)&&d.items.length>0&&!named.has(String(d.restaurant.name||"").trim().toLowerCase()))exact.push(report(d.restaurant,d.items,"public-herat-directory.json"));
 if(exact.some(row=>row.error))throw Error(exact.filter(row=>row.error).map(row=>row.source+': '+row.error).join('\n'));
 const date=process.env.REVIEW_DATE;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))throw Error('Set REVIEW_DATE=YYYY-MM-DD');
 const ids=Object.fromEntries(Object.keys(rules).map(k=>[k,exact.filter(x=>x.evidence[k]).map(x=>x.id).sort()]));
 console.log(JSON.stringify({date,scope:"Afghan Eats public Herat menus",sources:["restaurants.getMenu","restaurants.getBrowseMenu","/data/public-herat-directory.json"],menusReviewed:exact.length,ids}));
})().catch(e=>{console.error(e);process.exitCode=1;});