/* Dedicated applicant session; never reads or writes customer/staff/rider tokens.
 * Identity documents and private profile fields are sent only to authenticated
 * applicant endpoints and never persisted in browser storage. */
(() => {
 'use strict';
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const KEY='ae_rider_applicant_session_v1',VERIFY='ae_rider_verify_pending_v1',RESET='ae_rider_reset_pending_v1',DEMO='ae_rider_applicant_demo_v1';
 const fa=()=>document.documentElement.lang==='fa',copy=(en,da)=>fa()?da:en;
 function session(key,value){try{if(value===undefined)return sessionStorage.getItem(key);if(value===null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,value);}catch{}}
 const previewHost=/^deploy-preview-\d+--afghaneats\.netlify\.app$/.test(location.hostname)||['localhost','127.0.0.1'].includes(location.hostname);
 const pilot=!previewHost&&new URLSearchParams(location.search).get('pilot')==='1';
 const demo=previewHost&&(new URLSearchParams(location.search).get('demo')==='1'||session(DEMO)==='1');
 if(demo)session(DEMO,'1');else session(DEMO,null);
 let demoApi=null,me=null,step=1,authMode='register',inFlight=false,authReady=false,authAvailable=previewHost;
 const languageObserver=new MutationObserver(()=>{renderLanguage();if(me)renderMe();});
 languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const pathProfile='/rider-application.html';
 const profilePage=!!$('#raProfileShell');
 const status=()=>profilePage?$(!$('#raProfileShell').hidden?'#raStepStatus':'#raProfileStatus'):$('#raAuthStatus');
 const errText=err=>err?.status===401?copy('Sign in to your applicant account.','وارد حساب متقاضی شوید.'):copy(err?.message||'Please try again.','عملیات تکمیل نشد؛ دوباره کوشش کنید.');
 function message(text,error=false){const el=status();if(!el)return;el.hidden=!text;el.textContent=text||'';el.dataset.error=String(error);}
 function label(el,en,da){if(!el)return;el.replaceChildren();for(const [klass,txt] of [['en-copy',en],['fa-copy',da]]){const s=document.createElement('span');s.className=klass;s.textContent=txt;el.append(s);}}
 function renderLanguage(){
   $$('select option[data-en]').forEach(o=>o.textContent=copy(o.dataset.en,o.dataset.fa));
   if(!profilePage&&authReady)renderAuth();
 }
 function apiError(message,code){const e=new Error(message);e.status=code;return e;}
 async function rpc(method,input={},query=false,auth=true){
   if(demo){if(!demoApi)demoApi=(await import('/assets/rider-applicant-demo.js?v=20261230-1')).demoApplicantApi;return demoApi(method,input);}
   // Deploy-preview browsers do not submit real credentials or documents to production.
   if(previewHost)throw apiError(copy('This is a review build. Open the sample demonstration instead.','این نسخه برای بازبینی است؛ از نمونهٔ نمایشی استفاده کنید.'),503);
   const endpoint=window.AFGHAN_EATS_CONFIG?.apiBaseUrl;
   if(!endpoint)throw apiError('Applicant service unavailable',503);
   const data=JSON.stringify({json:input});
   const headers={Accept:'application/json','Content-Type':'application/json'};
   const token=session(KEY);
   if(auth&&token)headers.Authorization='Bearer '+token;
   const response=await fetch(endpoint+'/api/trpc/riderApplicant.'+method+(query?'?input='+encodeURIComponent(data):''),{
     method:query?'GET':'POST',headers,body:query?undefined:data,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)
   });
   const raw=await response.json().catch(()=>({}));if(!response.ok||raw.error)throw apiError(raw.error?.json?.message||raw.error?.message||'Applicant service unavailable',response.status);
   return raw.result?.data?.json ?? raw.result?.data;
 }
 async function legacyStatus(input){
   // Legacy applicants retain status lookup. The new account-protected
   // application records are excluded by the backend.
   if(previewHost)throw apiError('Review demo only',503);
   const endpoint=window.AFGHAN_EATS_CONFIG?.apiBaseUrl;
   const res=await fetch(endpoint+'/api/trpc/operations.applicationStatus?input='+encodeURIComponent(JSON.stringify({json:{type:'rider',...input}})),{cache:'no-store',credentials:'omit'});
   const raw=await res.json();if(!res.ok||raw.error)throw apiError(raw.error?.json?.message||'Application not found',res.status);return raw.result?.data?.json;
 }
 function navigateProfile(){location.assign(pathProfile+(demo?'?demo=1':pilot?'?pilot=1':''));}
 function navigateAuth(){location.assign('/rider'+(demo?'?demo=1':pilot?'?pilot=1&signin=1':'?signin=1'));}
 function authBusy(flag){inFlight=flag;const form=$('#raAuthForm');if(form)form.querySelectorAll('button,input').forEach(e=>e.disabled=flag);}
 function renderAuth(){
   const reg=authMode==='register',login=authMode==='login',recover=authMode==='recover',reset=authMode==='reset';
   $('#raRegisterName').hidden=!reg;
   const name=$('#raAuthForm [name=name]');name.required=reg;name.disabled=!reg;
   const email=$('#raAuthForm [name=email]');email.closest('label').hidden=reset;email.required=!reset;email.disabled=reset;
   $('#raPasswordRow').hidden=recover;const pass=$('#raAuthForm [name=password]');pass.required=!recover;pass.disabled=recover;pass.minLength=reg||reset?12:1;pass.autocomplete=reg||reset?'new-password':'current-password';
   $$('[data-auth-mode]').forEach(e=>{e.classList.toggle('active',e.dataset.authMode===authMode);e.setAttribute('aria-pressed',String(e.dataset.authMode===authMode));});
   $('#raRecover').hidden=reset||recover;
   label($('#raAuthTitle'),reg?'Create your account':login?'Sign in to your account':recover?'Recover your password':'Set a new password',reg?'حساب خود را ایجاد کنید':login?'وارد حساب خود شوید':recover?'بازیابی رمز عبور':'رمز جدید را تعیین کنید');
   label($('#raAuthSubmit'),reg?'Create account':login?'Sign in':recover?'Send recovery link':'Save new password',reg?'ایجاد حساب':login?'ورود':recover?'ارسال لینک بازیابی':'ذخیرهٔ رمز جدید');
 }
 async function finishAuth(result){
   if(!result?.token)throw apiError('Sign-in response was incomplete',500);
   session(KEY,result.token);
   const token=session(VERIFY);if(token){try{await rpc('verifyEmail',{token});session(VERIFY,null);}catch{session(VERIFY,null);}}
   navigateProfile();
 }
 function captureFragment(){
   const params=new URLSearchParams(location.hash.slice(1));const verify=params.get('verifyApplicant'),reset=params.get('resetApplicant');
   if(/^[a-f0-9]{64}$/.test(verify||'')){session(VERIFY,verify);history.replaceState(null,'',location.pathname+location.search);authMode='login';}
   if(/^[a-f0-9]{64}$/.test(reset||'')){session(RESET,reset);history.replaceState(null,'',location.pathname+location.search);authMode='reset';}
 }
 async function prepareGoogle(){
   if(profilePage||demo||previewHost||!authAvailable)return;
   try{
     const config=await rpc('googleConfig',{},true,false);if(!config?.clientId)return;
     // Load real Google GIS only on the public sign-in page, never the private
     // document/profile page. No auto prompt; applicant chooses the provider.
     await new Promise((resolve,reject)=>{if(window.google?.accounts?.id)return resolve();const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script);});
     const {nonce}=await rpc('googleChallenge',{},false,false);
     window.google.accounts.id.initialize({client_id:config.clientId,nonce,auto_select:false,callback:async credential=>{
       if(inFlight)return;authBusy(true);try{const result=await rpc('googleLogin',{credential:credential.credential,nonce},false,false);await finishAuth(result);}catch(e){message(errText(e),true);authBusy(false);prepareGoogle();}}});
     $('#raGoogleArea').hidden=false;$('#raGoogleButton').replaceChildren();window.google.accounts.id.renderButton($('#raGoogleButton'),{theme:'outline',size:'large',text:'continue_with',locale:fa()?'fa':'en',shape:'pill',width:Math.min(360,$('#raGoogleButton').parentElement.getBoundingClientRect().width||300)});
     $('#raGoogleArea').hidden=false;
   }catch{/* Email/password stays available when Google is not configured or blocked. */}
 }
 async function initAuth(){
   captureFragment();authReady=true;if(new URLSearchParams(location.search).get('signin')==='1'&&!session(RESET))authMode='login';
   if(session(RESET))authMode='reset';else if(session(VERIFY))authMode='login';
   if(demo){$('#raPreviewBanner').hidden=false;$('#raDemoActions').hidden=false;$('#raGoogleArea').hidden=false;const sampleGoogle=document.createElement('button');sampleGoogle.type='button';sampleGoogle.className='ra-button ra-secondary';label(sampleGoogle,'Google sign-in (sample only)','ورود با گوگل (فقط نمونه)');sampleGoogle.addEventListener('click',async()=>{if(inFlight)return;authBusy(true);try{await finishAuth(await rpc('sample',{},false,false));}catch(e){message(errText(e),true);authBusy(false);}});$('#raGoogleButton').append(sampleGoogle);$('#raDemoStart').addEventListener('click',async()=>{if(inFlight)return;authBusy(true);try{const result=await rpc('sample',{},false,false);await finishAuth(result);}catch(e){message(errText(e),true);authBusy(false);}});}
   else if(previewHost){$('#raPreviewBanner').hidden=false;$('#raPreviewBanner').textContent=copy('Preview only. To try the sample flow, choose the demonstration link. Do not enter real information.','فقط برای بازبینی. معلومات واقعی درج نکنید؛ نمونهٔ نمایشی را باز کنید.');$('#raDemoActions').hidden=false;$('#raDemoStart').addEventListener('click',()=>location.assign('/rider?demo=1'));}
   renderAuth();
   const notice=$('#raIntakeNotice'),controls=$('#raAuthControls');
   if(!previewHost){
     try{const a=await rpc('availability',{},true,false);authAvailable=a?.publicEnabled===true||(pilot&&a?.pilotEnabled===true);}
     catch{authAvailable=false;}
   }
   if(controls)controls.hidden=!authAvailable;
   if(notice){notice.hidden=authAvailable;if(!authAvailable)label(notice,'Rider registration is temporarily closed while the secure applicant service is being verified. Existing approved riders can use their rider portal.','ثبت‌نام رایدر تا تکمیل بررسی امنیتی حساب متقاضی موقتاً بسته است. رایدرهای تأییدشده همچنان از پورتال خود استفاده کنند.');}
   if(pilot&&authAvailable&&!previewHost&&notice){notice.hidden=false;label(notice,'Restricted testing only. Use synthetic profile and document samples. Do not upload real identity documents.','آزمایش محدود؛ فقط پروفایل و اسناد ساختگی استفاده کنید. تذکره و اسناد واقعی بارگذاری نشود.');}
   if(session(VERIFY)&&authAvailable)message(copy('Sign in to the account that requested this verification link.','به حسابی وارد شوید که این لینک تأیید را درخواست کرده است.'));
   $$('[data-auth-mode]').forEach(b=>b.addEventListener('click',()=>{authMode=b.dataset.authMode;session(RESET,null);message('');renderAuth();}));
   $('#raRecover').addEventListener('click',()=>{authMode='recover';message('');renderAuth();});
   $('#raAuthForm').addEventListener('submit',async e=>{
     e.preventDefault();if(inFlight||!authAvailable)return;const data=Object.fromEntries(new FormData(e.target));authBusy(true);message(copy('Please wait…','لطفاً صبر کنید…'));
     try{
       if(authMode==='recover'){await rpc('requestReset',{email:data.email},false,false);message(copy('If an eligible account exists, we sent a recovery link.','اگر حساب واجد شرایط وجود داشته باشد، لینک بازیابی ارسال می‌شود.'));return;}
       if(authMode==='reset'){const token=session(RESET);if(!token)throw apiError('Recovery link expired',400);await rpc('resetPassword',{token,password:data.password},false,false);session(RESET,null);authMode='login';$('#raAuthForm').reset();message(copy('Password saved. Sign in now.','رمز ذخیره شد؛ حالا وارد شوید.'));return;}
       const result=authMode==='register'?await rpc('register',{name:data.name,email:data.email,password:data.password},false,false):await rpc('login',{email:data.email,password:data.password},false,false);
       await finishAuth(result);
     }catch(err){message(errText(err),true);}finally{authBusy(false);renderAuth();}
   });
   $('#legacyRiderStatus')?.addEventListener('submit',async e=>{e.preventDefault();const result=$('#legacyRiderResult');result.textContent=copy('Checking…','در حال بررسی…');try{const data=await legacyStatus(Object.fromEntries(new FormData(e.target)));result.textContent=copy('Status: ','وضعیت: ')+statusText(data.status);}catch{result.textContent=copy('Application not found. New applicants should sign in.','درخواست پیدا نشد؛ متقاضیان جدید وارد حساب خود شوند.');}});
   if(authAvailable&&session(KEY)&&!session(RESET)&&!session(VERIFY)&&!previewHost)navigateProfile();
   else if(authAvailable&&session(KEY)&&session(VERIFY)&&!previewHost){rpc('verifyEmail',{token:session(VERIFY)}).then(()=>{session(VERIFY,null);navigateProfile();}).catch(()=>{session(KEY,null);});}
   prepareGoogle();
 }
 const steps=[
  ['fullName','fatherName','dateOfBirth','phone','currentAddress','nationalIdNumber','serviceArea'],
  ['vehicle','vehicleMakeModel','vehiclePlate','drivingLicenseNumber','drivingLicenseExpiry'],
  ['emergencyContactName','emergencyContactPhone'],
  ['profile_photo','national_id_front','driving_license_front']
 ];
 function statusText(value){return ({pending:copy('Pending review','منتظر بررسی'),reviewing:copy('Under review','در حال بررسی'),waitlisted:copy('Waitlisted','در فهرست انتظار'),approved:copy('Approved','تأیید شده'),rejected:copy('Not approved','تأیید نشده')})[value]||copy('Submitted','ارسال شده');}
 const fieldInputs=()=>$$('#raProfileForm input[name],#raProfileForm select[name],#raProfileForm textarea[name]');
 function vehicleMode(){const type=$('#raProfileForm [name=vehicle]')?.value;const driving=['car','motorcycle'].includes(type);$('#raDriverFields').hidden=!driving;$$('[data-driver]').forEach(e=>{e.required=driving;e.disabled=!driving});$$('[data-doc-kind^=driver]').forEach(row=>row.hidden=!driving);}
 function go(next,scroll=true){step=Math.min(5,Math.max(1,next));$$('[data-ra-panel]').forEach(p=>p.hidden=Number(p.dataset.raPanel)!==step);$$('[data-ra-step]').forEach(b=>{if(Number(b.dataset.raStep)===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});$('#raBack').hidden=step===1;$('#raNext').hidden=step===5;$('#raSave').hidden=step===5;$('#raProfileStatus').hidden=true;$('#raStepStatus').hidden=true;vehicleMode();if(scroll)requestAnimationFrame(()=>{if(innerWidth<=760)document.querySelector('.ra-profile-card').scrollIntoView({block:'start',behavior:'auto'});else window.scrollTo({top:0,behavior:'auto'});});}
 function showDocs(){for(const row of $$('[data-doc]')){const item=me?.documents?.find(d=>d.document_type===row.dataset.doc);const status=row.querySelector('[data-doc-status]');status.textContent=item?copy('Uploaded: ','بارگذاری شد: ')+String(item.file_name||copy('Document','سند')):copy('Not uploaded','بارگذاری نشده');row.querySelector('[data-remove]').hidden=!item;}}
 function renderProgress(){
   const missing=new Set(me?.missing||[]);let count=0;
   steps.forEach((s,i)=>{const done=!s.some(k=>missing.has(k));if(done)count++;const b=$('[data-ra-step="'+(i+1)+'"] [data-step-check]');if(b)b.textContent=done?'✓':'';});
   $('#raProgress').value=count;$('#raProgressText').textContent=count+' / 5';
   const list=$('#raReviewList');list.replaceChildren();const titles=[['Personal information','معلومات شخصی'],['Vehicle details','مشخصات وسیلهٔ نقلیه'],['Emergency contact','تماس اضطراری'],['Private documents','اسناد خصوصی']];
   steps.forEach((s,i)=>{const done=!s.some(k=>missing.has(k));const row=document.createElement('div'),labelEl=document.createElement('span'),badge=document.createElement('b');labelEl.textContent=copy(...titles[i]);badge.textContent=done?copy('Complete ✓','تکمیل ✓'):copy('Incomplete','ناقص');badge.classList.toggle('ok',done);row.append(labelEl,badge);list.append(row);});
   $('#raSubmit').disabled=missing.size>0||!$('#raDeclaration').checked||inFlight;
 }
 function renderMe(){
   if(!me)return;$('#raProfileAccount').textContent=me.account.name+' · '+me.account.email;
   $('#raVerifyPanel').hidden=me.account.emailVerified;
   $('#raProfileShell').hidden=!me.account.emailVerified||!!me.submitted;
   $('#raSubmittedPanel').hidden=!me.submitted;$('#raAdminDemo').hidden=!(demo&&me.submitted);
   if(me.submitted){$('#raSubmittedReference').textContent=me.submitted.reference;$('#raSubmittedStatus').textContent=statusText(me.submitted.status);return;}
   if(!me.account.emailVerified){if(demo)$('#raDemoVerify').hidden=false;return;}
   showDocs();renderProgress();vehicleMode();
 }
 function fillDraft(){const d=me?.draft||{};for(const e of fieldInputs()){if(d[e.name]!=null)e.value=d[e.name];}}
 async function fetchMe({fill=false}={}){me=await rpc('me',{},true);if(fill)fillDraft();renderMe();return me;}
 async function saveDraft(){const data={};for(const e of fieldInputs()){if(e.disabled)continue;if(e.name==='vehicle'&&!e.value)continue;data[e.name]=e.value;}await rpc('saveProfile',data);await fetchMe();}
 function validatePanel(){const p=$('[data-ra-panel="'+step+'"]');for(const e of p.querySelectorAll('input[required],select[required],textarea[required]'))if(!e.disabled&&!e.reportValidity())return false;return true;}
 async function secureFilePayload(file,kind){
   if(!file)throw apiError('Choose a file',400);
   const allowed=['image/jpeg','image/png','image/webp','application/pdf'];if(!allowed.includes(file.type)||(kind==='profile_photo'&&file.type==='application/pdf'))throw apiError('Choose JPG, PNG, WebP or PDF (photo must be an image)',400);
   if(file.size>15*1024*1024)throw apiError('Please choose a smaller file',400);
   let blob=file;
   if(file.type.startsWith('image/')&&file.size>680000){
     const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);});
     try{const img=new Image();img.src=url;await img.decode();let size=Math.min(1600,Math.max(img.naturalWidth,img.naturalHeight)),quality=.87;const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');for(let i=0;i<8;i++){const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',quality));if(blob&&blob.size<=680000)break;size*=.76;quality=Math.max(.55,quality-.07);}
     }finally{/* no external URL or retained object URL */}
   }
   if(!blob||blob.size>700000)throw apiError('The document must be smaller than 700 KB',400);
   const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(blob);});
   return {fileName:blob.type===file.type?file.name:file.name.replace(/\.[^.]+$/,'')+'.jpg',mimeType:blob.type,base64};
 }
 function profileBusy(value){inFlight=value;for(const b of [$('#raSave'),$('#raNext'),$('#raBack'),$('#raSubmit')])if(b)b.disabled=value;if(!value&&me)renderProgress();}
 async function initProfile(){
   if(demo)$('#raPreviewBanner').hidden=false;
   if(pilot){const banner=$('#raPreviewBanner');banner.hidden=false;label(banner,'Restricted testing only. Use synthetic profile and document samples.','آزمایش محدود؛ فقط پروفایل و اسناد ساختگی استفاده کنید.');}
   $('#raLogout').addEventListener('click',async()=>{try{await rpc('logout');}catch{}session(KEY,null);session(VERIFY,null);navigateAuth();});
   if(!demo&&!session(KEY)){navigateAuth();return;}
   try{await fetchMe({fill:true});message('');if(me.account.emailVerified&&!me.submitted)go(1,false);}catch(e){message(errText(e),true);if(e.status===401){session(KEY,null);navigateAuth();}return;}
   $('#raCheckVerification').addEventListener('click',async()=>{try{const token=session(VERIFY);if(token){await rpc('verifyEmail',{token});session(VERIFY,null);}await fetchMe({fill:true});if(me.account.emailVerified){message('');go(1);}else message(copy('Email is not verified yet. Check your inbox.','ایمیل هنوز تأیید نشده؛ صندوق پیام‌ها را ببینید.'));}catch(e){message(errText(e),true);}});
   $('#raResendVerification').addEventListener('click',async()=>{try{const r=await rpc('resendVerification');message(r.verificationEmailSent||r.alreadyRequested?copy('Check your email for the link.','لینک تأیید را در ایمیل‌تان ببینید.'):copy('Email was not sent. Try again later.','ایمیل ارسال نشد؛ بعداً دوباره کوشش کنید.'),!r.verificationEmailSent&&!r.alreadyRequested);}catch(e){message(errText(e),true);}});
   $('#raDemoVerify').addEventListener('click',async()=>{if(!demo)return;await rpc('demoVerify');await fetchMe({fill:true});go(1);});
   $('[name=vehicle]').addEventListener('change',vehicleMode);
   $$('[data-ra-step]').forEach(b=>b.addEventListener('click',async()=>{if(inFlight)return;profileBusy(true);try{await saveDraft();go(Number(b.dataset.raStep));}catch(e){message(errText(e),true);}finally{profileBusy(false);}}));
   $('#raBack').addEventListener('click',async()=>{if(inFlight)return;profileBusy(true);try{await saveDraft();go(step-1);}catch(e){message(errText(e),true);}finally{profileBusy(false);}});
   $('#raSave').addEventListener('click',async()=>{if(inFlight)return;profileBusy(true);try{await saveDraft();message(copy('Draft saved in your account.','پیش‌نویس در حساب‌تان ذخیره شد.'));}catch(e){message(errText(e),true);}finally{profileBusy(false);}});
   $('#raNext').addEventListener('click',async()=>{if(inFlight||!validatePanel())return;profileBusy(true);try{await saveDraft();if(step===4&&steps[3].some(k=>(me.missing||[]).includes(k))){message(copy('Upload all required documents before continuing.','تمام اسناد ضروری را قبل از ادامه بارگذاری کنید.'),true);return;}go(step+1);}catch(e){message(errText(e),true);}finally{profileBusy(false);}});
   if(demo)for(const input of $$('[data-file]')){
     const row=input.closest('[data-doc]'),labelEl=input.closest('.ra-file-label');labelEl.hidden=true;
     const button=document.createElement('button');button.type='button';button.className='ra-button ra-secondary';label(button,'Use sample','سند نمونه');button.addEventListener('click',async()=>{await rpc('uploadDocument',{documentType:input.dataset.file});await fetchMe();});row.querySelector('.ra-doc-actions').prepend(button);
   }
   $$('[data-file]').forEach(input=>input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;const row=input.closest('[data-doc]'),info=row.querySelector('[data-doc-status]');input.disabled=true;info.textContent=copy('Uploading securely…','در حال بارگذاری…');try{const payload=await secureFilePayload(file,input.dataset.file);await rpc('uploadDocument',{documentType:input.dataset.file,...payload});await fetchMe();}catch(e){info.textContent=errText(e);message(errText(e),true);}finally{input.value='';input.disabled=false;}}));
   $$('[data-remove]').forEach(b=>b.addEventListener('click',async()=>{try{await rpc('removeDocument',{documentType:b.dataset.remove});await fetchMe();}catch(e){message(errText(e),true);}}));
   $('#raDeclaration').addEventListener('change',renderProgress);
   $('#raProfileForm').addEventListener('submit',e=>e.preventDefault());
   $('#raSubmit').addEventListener('click',async()=>{if(inFlight||!$('#raDeclaration').checked)return;profileBusy(true);try{await saveDraft();if(me.missing.length){message(copy('Complete the missing information before submission.','معلومات ناقص را پیش از ارسال تکمیل کنید.'),true);return;}await rpc('submit',{declaration:true});await fetchMe();message('');window.scrollTo({top:0,behavior:'auto'});}catch(e){message(errText(e),true);}finally{profileBusy(false);}});
 }
 renderLanguage();if(profilePage)initProfile();else initAuth();
})();
