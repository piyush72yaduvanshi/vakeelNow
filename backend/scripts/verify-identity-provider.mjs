// Opt-in live JWKS verification, never a public signup or token issuance flow.
import {createOidcAuthenticator} from '../src/middleware/oidc-auth.mjs';
import {requireSecret} from '../src/config/secrets.mjs';
try{
 if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_IDP_SMOKE!=='true')throw Error('Approval required.');
 const {issuer,audience,jwksUri,allowedClientIds}=await import('../src/config/environment.mjs');
 const expected=process.env.EXPECTED_SYNTHETIC_SUBJECT;
 const office=process.env.SYNTHETIC_OFFICE_ID;
 if(!expected||!office)throw Error('Synthetic identity manifest required.');
 const token=requireSecret('OIDC_ACCESS_TOKEN');
 const authenticate=createOidcAuthenticator({issuer,audience,jwksUri,allowedClientIds});
 const req={headers:{authorization:'Bearer '+token,'x-office-id':office}};
 await authenticate(req);
 if(req.identity.subject!==expected)throw Error('Identity mismatch.');
 console.log(JSON.stringify({syntheticOnly:true,liveJwksVerified:true,subjectMatched:true}));
}catch{console.error('Identity provider verification failed; no credentials or identity details logged.');process.exitCode=1}
