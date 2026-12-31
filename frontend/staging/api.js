const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class StagingApi {
 #token; #office; #fetch;
 constructor({token,office,fetchImpl=globalThis.fetch.bind(globalThis)}){
  if(typeof token!=='string'||!token.trim()||token.length>16384||!uuid.test(office))throw Error('Valid staging token and office UUID required.');
  this.#token=token.trim();this.#office=office;this.#fetch=fetchImpl;
 }
 disconnect(){this.#token=null}
 async call(path,{method='GET',body,key}={}){
  if(!this.#token)throw Error('Connect first.');
  if(!/^\/v1\/[a-zA-Z0-9/_?=&%-]+$/.test(path)||path.includes('..')||path.includes('//'))throw Error('Invalid staging endpoint.');
  const response=await this.#fetch(path,{method,credentials:'omit',cache:'no-store',redirect:'error',
   headers:{Authorization:'Bearer '+this.#token,'X-Office-Id':this.#office,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(key?{'Idempotency-Key':key}:{})},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
  if(response.status===401){this.disconnect();throw Error('Session expired. Disconnect and reconnect with an authorized staging token.')}
  if(!response.ok){const e=await response.json().catch(()=>null);throw Error(e?.error?.message||'Staging request rejected.')}
  return response.json();
 }
}
