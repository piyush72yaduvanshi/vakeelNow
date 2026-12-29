// Offline workload validation only. JWT signature/authorization is enforced by the API.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const HOLD_SECONDS=600;
export function validateAccount(a,decode,now=Math.floor(Date.now()/1000)){
 if(!a||typeof a.token!=='string'||a.token.length>16384||!uuid.test(a.officeId)||typeof a.subject!=='string'||!a.subject||!['client','advocate','operator'].includes(a.role))throw Error('Invalid synthetic account.');
 let claims,header;
 try{({claims,header}=decode(a.token))}catch{throw Error('Invalid access token structure.')}
 if(!claims||!header||!['at+jwt','application/at+jwt'].includes(header.typ)||!['RS256','ES256'].includes(header.alg)||claims.sub!==a.subject||typeof claims.iss!=='string'||!Number.isFinite(claims.iat)||!Number.isFinite(claims.exp)||claims.iat>now+5||Math.min(claims.exp,claims.iat+900)<now+HOLD_SECONDS+45)throw Error('Token does not meet the 10-minute synthetic workload validity window.');
 return JSON.stringify([claims.iss,claims.sub]);
}
export function validateShard(accounts,count,decode,seen=new Set(),now){
 if(!Number.isInteger(count)||count<1||count>5000||!Array.isArray(accounts)||accounts.length!==count)throw Error('Each shard needs exactly one synthetic account per VU (1–5000).');
 for(const account of accounts){
  const id=validateAccount(account,decode,now);
  if(seen.has(id))throw Error('Duplicate synthetic identity across workload.');
  seen.add(id);
 }
 return count;
}
