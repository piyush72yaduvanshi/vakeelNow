import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {createOidcAuthenticator} from '../../src/middleware/oidc-auth.mjs';

test('remote JWKS adapter caches keys; rejects ID tokens, wrong issuer/audience/client, expired and invalid signature',async()=>{
 const {privateKey,publicKey}=await generateKeyPair('RS256');
 const jwk=await exportJWK(publicKey);jwk.kid='trusted';jwk.alg='RS256';
 const issuer='https://synthetic.invalid',audience='vn-api',jwksUri=new URL(issuer+'/jwks');
 let calls=0;
 const authenticate=createOidcAuthenticator({issuer,audience,jwksUri,allowedClientIds:['vn-client'],fetchImpl:async(url,options)=>{
  calls++;assert.equal(url,jwksUri.href);assert.equal(options.redirect,'manual');
  return Response.json({keys:[jwk]});
 }});
 const token=async({typ='at+jwt',aud=audience,iss=issuer,client='vn-client',exp='5m',iat=Math.floor(Date.now()/1000),key=privateKey,kid='trusted'}={})=>
  new SignJWT({client_id:client,jti:'fictional-id',role:'operator'}).setProtectedHeader({alg:'RS256',kid,typ}).setIssuer(iss).setAudience(aud).setSubject('fictional-subject').setIssuedAt(iat).setExpirationTime(exp).sign(key);
 const req=async(options)=>({headers:{authorization:'Bearer '+await token(options),'x-office-id':'00000000-0000-4000-8000-000000000001'}});
 const first=await req();await authenticate(first);assert.deepEqual(first.identity,{issuer,subject:'fictional-subject'});
 await authenticate(await req({typ:'application/at+jwt'}));assert.equal(calls,1);
 const other=await generateKeyPair('RS256');
 for(const options of [{typ:'JWT'},{aud:'not-api'},{iss:'https://other.invalid'},{client:'not-approved'},{exp:'-1m'},{iat:Math.floor(Date.now()/1000)-3600},{key:other.privateKey},{kid:'unknown'}]){
  const request=await req(options);await assert.rejects(authenticate(request),e=>e.status===401);
 }
 assert.equal(calls,1);
 const down=createOidcAuthenticator({issuer,audience,jwksUri,allowedClientIds:['vn-client'],fetchImpl:async()=>new Response(null,{status:302,headers:{location:'https://redirect.invalid'}})});
 await assert.rejects(down(await req()),e=>e.status===401);
});
