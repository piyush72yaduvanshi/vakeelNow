// Real network call to a loopback test sink only. This is NOT an email/SMS/push provider.
export function createSyntheticNotificationTransport(raw,fetchImpl=globalThis.fetch.bind(globalThis)){
 const url=new URL(raw);
 if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||url.pathname!=='/deliver'||url.username||url.password||url.search||url.hash)throw Error('A literal loopback synthetic delivery sink is required.');
 return {async send(event){
  const idempotencyKey=event.eventId+':'+event.channel;
  const response=await fetchImpl(url,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(3000),
   headers:{'Content-Type':'application/json','Idempotency-Key':idempotencyKey},
   body:JSON.stringify({...event,syntheticOnly:true})});
  if(!response.ok){await response.body?.cancel();throw Error('Synthetic sink rejected delivery.');}
  // Fixed, bounded acknowledgment; no server response content is processed.
  const ack=response.headers.get('x-synthetic-ack');await response.body?.cancel();
  if(ack!==idempotencyKey)throw Error('Synthetic delivery acknowledgment missing.');
 }};
}
