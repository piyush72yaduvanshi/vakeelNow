// Real loopback HTTPS/JWKS transport with an ephemeral trusted test certificate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync,spawn} from 'node:child_process';
import {createServer} from 'node:https';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';

test('OIDC smoke validates actual HTTPS JWKS transport, trusted CA and synthetic subject',async t=>{
 const d=mkdtempSync(join(tmpdir(),'vn-oidc-'));t.after(()=>rmSync(d,{recursive:true,force:true}));
 const cert=join(d,'cert.pem'),key=join(d,'key.pem'),tokenFile=join(d,'token');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
 const pair=await generateKeyPair('RS256'),jwk=await exportJWK(pair.publicKey);jwk.kid='ci-key';
 let calls=0;
 const server=createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
  if(req.url!=='/jwks'){res.writeHead(404);return res.end()}
  calls++;res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({keys:[jwk]}));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const issuer='https://127.0.0.1:'+server.address().port;
 const token=await new SignJWT({client_id:'synthetic-client',jti:'synthetic-unique-id'}).setProtectedHeader({alg:'RS256',typ:'at+jwt',kid:jwk.kid}).setIssuer(issuer).setAudience('synthetic-api').setSubject('synthetic-subject').setIssuedAt().setExpirationTime('4m').sign(pair.privateKey);
 writeFileSync(tokenFile,token,{mode:0o600});
 const env={...process.env,SYNTHETIC_ONLY:'true',APPROVE_SYNTHETIC_IDP_SMOKE:'true',OIDC_ISSUER:issuer,OIDC_AUDIENCE:'synthetic-api',OIDC_JWKS_URI:issuer+'/jwks',OIDC_ALLOWED_CLIENT_IDS:'synthetic-client',EXPECTED_SYNTHETIC_SUBJECT:'synthetic-subject',SYNTHETIC_OFFICE_ID:'00000000-0000-4000-8000-000000000001',OIDC_ACCESS_TOKEN_FILE:tokenFile};
 // Don't inherit a direct token or a TLS bypass.
 delete env.OIDC_ACCESS_TOKEN;delete env.NODE_TLS_REJECT_UNAUTHORIZED;
 const script=new URL('../../scripts/verify-identity-provider.mjs',import.meta.url);
 const run=extra=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[script.pathname],{env:{...env,...extra},stdio:['ignore','pipe','pipe']});
  let out='';child.stdout.on('data',b=>out+=b);child.on('error',reject);
  child.on('close',code=>resolve({code,out}));
 });
 const success=await run({NODE_EXTRA_CA_CERTS:cert});assert.equal(success.code,0);assert.equal(JSON.parse(success.out).liveJwksVerified,true);assert.equal(calls,1);
 const mismatch=await run({NODE_EXTRA_CA_CERTS:cert,EXPECTED_SYNTHETIC_SUBJECT:'different-subject'});assert.equal(mismatch.code,1);
 const untrusted=await run({NODE_EXTRA_CA_CERTS:''});assert.equal(untrusted.code,1);
});
