import {createRemoteJWKSet,jwtVerify,customFetch} from 'jose';
import {ApiError,UUID,requireCondition} from '../module/tenant/requests/requests.domain.mjs';

export function createOidcAuthenticator({issuer,audience,jwksUri,resolveKey,allowedClientIds,fetchImpl=fetch}){
 const clients=new Set(allowedClientIds);
 if(!clients.size||[...clients].some(x=>typeof x!=='string'||!x||x.length>255))throw Error('Explicit OIDC client allowlist required.');
 const jwks=resolveKey||createRemoteJWKSet(jwksUri,{timeoutDuration:3000,cooldownDuration:30000,cacheMaxAge:300000,
  [customFetch]:fetchImpl});
 return async(req)=>{
  const auth=req.headers.authorization;
  requireCondition(typeof auth==='string'&&auth.startsWith('Bearer ')&&auth.length<16384,401,'UNAUTHENTICATED','Sign in first.');
  requireCondition(typeof req.headers['x-office-id']==='string'&&UUID.test(req.headers['x-office-id']),400,'OFFICE_REQUIRED','A valid office is required.');
  try{
   const {payload}=await jwtVerify(auth.slice(7),jwks,{issuer,audience,typ:'at+jwt',algorithms:['RS256','ES256'],
    requiredClaims:['sub','exp','iat','client_id','jti'],maxTokenAge:'15m',clockTolerance:5});
   requireCondition(typeof payload.sub==='string'&&payload.sub.length>0&&payload.sub.length<=255&&
    typeof payload.jti==='string'&&payload.jti.length>0&&payload.jti.length<=255&&clients.has(payload.client_id),
    401,'UNAUTHENTICATED','Invalid session.');
   // Identity only: role and office membership always come from the database.
   req.identity={issuer,subject:payload.sub};req.officeId=req.headers['x-office-id'].toLowerCase();
  }catch(e){if(e instanceof ApiError)throw e;throw new ApiError(401,'UNAUTHENTICATED','Invalid or expired session.')}
 };
}
