import {createRemoteJWKSet,jwtVerify} from 'jose';
import {ApiError,UUID,requireCondition} from '../module/tenant/requests/requests.domain.mjs';
export function createOidcAuthenticator({issuer,audience,jwksUri,resolveKey}){
  const jwks=resolveKey || createRemoteJWKSet(jwksUri,{timeoutDuration:3000,cooldownDuration:30000});
  return async(req)=>{
  const auth=req.headers.authorization;
  requireCondition(typeof auth==='string'&&auth.startsWith('Bearer ')&&auth.length<16384,401,'UNAUTHENTICATED','Sign in first.');
  requireCondition(typeof req.headers['x-office-id']==='string'&&UUID.test(req.headers['x-office-id']),400,'OFFICE_REQUIRED','A valid office is required.');
  try{
    const {payload}=await jwtVerify(auth.slice(7),jwks,{issuer,audience,algorithms:['RS256','ES256'],requiredClaims:['sub','exp','iat']});
    requireCondition(typeof payload.sub==='string'&&payload.sub.length>0&&payload.sub.length<=255,401,'UNAUTHENTICATED','Invalid session.');
    req.identity={issuer,subject:payload.sub};req.officeId=req.headers['x-office-id'].toLowerCase();
  }catch(e){if(e instanceof ApiError)throw e;throw new ApiError(401,'UNAUTHENTICATED','Invalid or expired session.')}
};
}
