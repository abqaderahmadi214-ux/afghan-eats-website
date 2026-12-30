/* Stable 34-province application location catalogue. Labels are bilingual. */
(function(){
  'use strict';
  const provinces=[["badakhshan","Badakhshan","بدخشان"],["badghis","Badghis","بادغیس"],["baghlan","Baghlan","بغلان"],["balkh","Balkh","بلخ"],["bamyan","Bamyan","بامیان"],["daykundi","Daykundi","دایکندی"],["farah","Farah","فراه"],["faryab","Faryab","فاریاب"],["ghazni","Ghazni","غزنی"],["ghor","Ghor","غور"],["helmand","Helmand","هلمند"],["herat","Herat","هرات"],["jawzjan","Jawzjan","جوزجان"],["kabul","Kabul","کابل"],["kandahar","Kandahar","کندهار"],["kapisa","Kapisa","کاپیسا"],["khost","Khost","خوست"],["kunar","Kunar","کنر"],["kunduz","Kunduz","کندز"],["laghman","Laghman","لغمان"],["logar","Logar","لوگر"],["nangarhar","Nangarhar","ننگرهار"],["nimroz","Nimroz","نیمروز"],["nuristan","Nuristan","نورستان"],["paktika","Paktika","پکتیکا"],["paktiya","Paktiya","پکتیا"],["panjshir","Panjshir","پنجشیر"],["parwan","Parwan","پروان"],["samangan","Samangan","سمنگان"],["sar-e-pul","Sar-e Pul","سرپل"],["takhar","Takhar","تخار"],["uruzgan","Uruzgan","ارزگان"],["wardak","Wardak","میدان وردک"],["zabul","Zabul","زابل"]];
  const lookup=new Map(provinces.map(row=>[row[0],row]));
  function province(value){const key=String(value||'').trim();if(!lookup.has(key))throw new Error('Select a valid province / ولایت معتبر را انتخاب کنید');return key;}
  function address(provinceValue,detail,max=800){
    const row=lookup.get(province(provinceValue));
    const text=String(detail||'').trim();
    if(text.length<5)throw new Error('Enter a complete address / آدرس کامل وارد کنید');
    const value='Province: '+row[1]+' / '+row[2]+' — '+text;
    if(value.length>max)throw new Error('Address is too long / آدرس بیش از حد طولانی است');
    return value;
  }
  function retailRegion(value){const key=province(value);return key==='herat'?'herat':'province-'+key;}
  window.AEProvinces=Object.freeze({province,address,retailRegion,catalogue:Object.freeze(provinces.map(r=>Object.freeze([...r])))});
})();
