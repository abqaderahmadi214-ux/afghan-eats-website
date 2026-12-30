/* Review-only in-browser sample runner. Never performs network requests.
 * The application controller loads this module only on an explicit demo
 * route on Netlify deployment previews or localhost. */
const KEY='ae_rider_applicant_demo_data_v1';
const host=location.hostname;
if(!/^deploy-preview-\d+--afghaneats\.netlify\.app$/.test(host)&&!['localhost','127.0.0.1'].includes(host))throw new Error('Review demonstration is unavailable on the public website');
const baseProfile={fullName:'Sample Rider',fatherName:'Sample Parent',dateOfBirth:'1996-02-01',phone:'0790000000',whatsapp:'',currentAddress:'Sample street, Herat',nationalIdNumber:'DEMO-0000',serviceArea:'Herat',vehicle:'motorcycle',vehicleMakeModel:'Sample motorcycle',vehiclePlate:'DEMO-00',drivingLicenseNumber:'DEMO-LIC',drivingLicenseExpiry:'2030-01-01',emergencyContactName:'Sample Contact',emergencyContactPhone:'0790000001',experience:'Sample delivery experience',notes:''};
let state;function persist(){try{sessionStorage.setItem(KEY,JSON.stringify(state));}catch{}}
function read(){try{const s=JSON.parse(sessionStorage.getItem(KEY)||'null');if(s)return s;}catch{}return null;}
state=read()||{account:{email:'rider@example.invalid',name:'Sample Rider',emailVerified:false,googleLinked:false},draft:{...baseProfile},documents:[],submitted:null,loggedIn:false};
const allowed=['fullName','fatherName','dateOfBirth','phone','currentAddress','nationalIdNumber','serviceArea','vehicle','emergencyContactName','emergencyContactPhone'];
function missing(){if(state.submitted)return [];const result=allowed.filter(k=>!state.draft[k]);if(['motorcycle','car'].includes(state.draft.vehicle))for(const k of ['vehicleMakeModel','vehiclePlate','drivingLicenseNumber','drivingLicenseExpiry'])if(!state.draft[k])result.push(k);for(const d of ['profile_photo','national_id_front',...(['motorcycle','car'].includes(state.draft.vehicle)?['driving_license_front']:[])])if(!state.documents.some(x=>x.document_type===d))result.push(d);return result;}
export async function demoApplicantApi(method,input={}){
 // Synthetic identity; entered account credentials are discarded.
 if(method==='sample'||method==='register'||method==='login'){state={account:{email:'rider@example.invalid',name:'Sample Rider',emailVerified:method==='sample',googleLinked:false},draft:{...baseProfile},documents:[],submitted:null,loggedIn:true};persist();return {token:'demo-synthetic',emailVerified:state.account.emailVerified,verificationEmailSent:false};}
 if(method==='requestReset'||method==='resetPassword')return {success:true};
 if(!state.loggedIn){const e=new Error('Sample account not signed in');e.status=401;throw e;}
 if(method==='me')return {...structuredClone(state),missing:state.account.emailVerified?missing():['email']};
 if(method==='demoVerify'||method==='verifyEmail'){state.account.emailVerified=true;persist();return {success:true};}
 if(method==='resendVerification')return {verificationEmailSent:false,alreadyRequested:true};
 if(method==='logout'){state.loggedIn=false;persist();sessionStorage.removeItem(KEY);return {success:true};}
 if(!state.account.emailVerified)throw new Error('Verify sample email first.');
 if(state.submitted&&method!=='submit')throw new Error('Already submitted');
 if(method==='saveProfile'){
   // Only the sample state is retained; no user-supplied contact, document or
   // identity values ever leave the browser. Preserve completed sample fields.
   for(const [k,v] of Object.entries(input))if(Object.hasOwn(baseProfile,k))state.draft[k]=v?baseProfile[k]:'';
   if(input.vehicle&&['motorcycle','car','bicycle','walking'].includes(input.vehicle))state.draft.vehicle=input.vehicle;
   persist();return {success:true};
 }
 if(method==='uploadDocument'){
   state.documents=state.documents.filter(d=>d.document_type!==input.documentType);state.documents.push({document_type:input.documentType,file_name:'sample-document.jpg',mime_type:'image/jpeg',file_size:1200});persist();return {success:true};
 }
 if(method==='removeDocument'){state.documents=state.documents.filter(d=>d.document_type!==input.documentType);persist();return{success:true};}
 if(method==='submit'){if(state.submitted)return{success:true,...state.submitted};if(missing().length||!input.declaration)throw new Error('Complete the sample application');state.submitted={reference:'DEMO-AER-001',status:'pending'};persist();return{success:true,...state.submitted};}
 throw new Error('Demo action unavailable');
}
