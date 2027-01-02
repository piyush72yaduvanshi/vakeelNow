// One-shot sandbox API checks, deliberately separate from the dispatch queue.
// Provider acceptance is not delivery. No caller-supplied recipients or matter data.
export async function probeNotificationProvider(channel,config,fetchImpl=globalThis.fetch.bind(globalThis)){
 let url,headers,body,field;
 const message='VakeelNow fictional provider verification; no customer data.';
 if(channel==='email'){
  if(!config.key||!/^probe-[a-f0-9-]{36}$/.test(config.probeId))throw Error('Missing scoped test email configuration.');
  url='https://api.resend.com/emails';headers={Authorization:'Bearer '+config.key,'Content-Type':'application/json','Idempotency-Key':config.probeId};
  body=JSON.stringify({from:'onboarding@resend.dev',to:['delivered@resend.dev'],subject:'Synthetic provider probe',text:message});field='id';
 }else if(channel==='sms'){
  if(!/^AC[a-fA-F0-9]{32}$/.test(config.sid||'')||!config.token)throw Error('Twilio test credentials required.');
  url='https://api.twilio.com/2010-04-01/Accounts/'+config.sid+'/Messages.json';
  headers={Authorization:'Basic '+Buffer.from(config.sid+':'+config.token).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'};
  // Reserved fictional 555-01xx NANP destination; never source actual numbers from records.
  body=new URLSearchParams({From:'+15005550006',To:'+12025550101',Body:message}).toString();field='sid';
 }else if(channel==='push'){
  if(!/^[a-z][a-z0-9-]{4,29}$/.test(config.project||'')||!config.token)throw Error('FCM sandbox project and scoped access token required.');
  url='https://fcm.googleapis.com/v1/projects/'+config.project+'/messages:send';
  headers={Authorization:'Bearer '+config.token,'Content-Type':'application/json'};
  body=JSON.stringify({validate_only:true,message:{topic:'vakeelnow-synthetic-probe',notification:{title:'Synthetic probe',body:message}}});field='name';
 }else throw Error('Unsupported provider channel.');
 try{
  const response=await fetchImpl(url,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(5000),cache:'no-store'});
  if(!response.ok){await response.body?.cancel();throw Error()}
  // Bound response memory, discard provider identifiers instead of logging them.
  const reader=response.body?.getReader();if(!reader)throw Error();let size=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384)throw Error();chunks.push(Buffer.from(value));}}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(typeof data[field]!=='string'||!data[field]||data[field].length>512)throw Error();
  return {channel,status:'sandbox_api_accepted',actualDelivery:false};
 }catch{throw Error('Sandbox provider probe failed. Inspect provider dashboard privately.');}
}
