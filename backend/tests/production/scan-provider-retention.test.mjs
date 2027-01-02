import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {mkdtemp,mkdir,writeFile,utimes,rm,readdir,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClamdScanner} from '../../src/module/operations/scanning/clamd.mjs';
import {probeNotificationProvider} from '../../src/module/operations/notifications/provider-probes.mjs';
import {expireLocalBundles} from '../../../ops/backup/expire-local-bundles.mjs';
test('loopback ClamAV wire format, strict positive/negative verdicts and fail-closed errors',async()=>{
 const bytes=Buffer.from('%PDF-1.4 fictional');let reply='stream: OK\0';
 const server=createServer(socket=>{let data=Buffer.alloc(0);socket.on('data',chunk=>{
  data=Buffer.concat([data,chunk]);if(data.length<bytes.length+18)return;
  assert.equal(data.subarray(0,10).toString(),'zINSTREAM\0');assert.equal(data.readUInt32BE(10),bytes.length);
  assert.deepEqual(data.subarray(14,-4),bytes);assert.equal(data.readUInt32BE(data.length-4),0);socket.end(reply);
 })});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const scanner=createClamdScanner(server.address().port);
  assert.equal(await scanner.scan(bytes),'clean');
  reply='stream: Fictional.Test FOUND\0';assert.equal(await scanner.scan(bytes),'blocked');
  reply='stream: error ERROR\0';await assert.rejects(scanner.scan(bytes),/no conclusive/);
  reply='stream: OK';await assert.rejects(scanner.scan(bytes),/Incomplete/);
 }finally{await new Promise(r=>server.close(r))}
});
test('provider probes fixed recipients, sandbox endpoints, validation only and response bounds',async()=>{
 const cases=[
  ['email',{key:'fake',probeId:'probe-00000000-0000-4000-8000-000000000001'},'https://api.resend.com/emails',{id:'fake-id'}],
  ['sms',{sid:'AC'+'1'.repeat(32),token:'fake'},'https://api.twilio.com/2010-04-01/Accounts/AC'+'1'.repeat(32)+'/Messages.json',{sid:'fake-id'}],
  ['push',{project:'fictional-project',token:'fake'},'https://fcm.googleapis.com/v1/projects/fictional-project/messages:send',{name:'fake-id'}]
 ];
 for(const [channel,config,expected,result] of cases){
  const out=await probeNotificationProvider(channel,{...config,recipient:'untrusted'},async(url,options)=>{
   assert.equal(url,expected);assert.equal(options.redirect,'error');assert.ok(!options.body.includes('untrusted'));
   if(channel==='email')assert.deepEqual(JSON.parse(options.body).to,['delivered@resend.dev']);
   if(channel==='sms')assert.equal(new URLSearchParams(options.body).get('To'),'+12025550101');
   if(channel==='push')assert.equal(JSON.parse(options.body).validate_only,true);
   return new Response(JSON.stringify(result));
  });
  assert.equal(out.actualDelivery,false);
  await assert.rejects(probeNotificationProvider(channel,config,async()=>new Response('{}')),/probe failed/);
  await assert.rejects(probeNotificationProvider(channel,config,async()=>new Response('x'.repeat(17000))),/probe failed/);
  await assert.rejects(probeNotificationProvider(channel,config,async()=>new Response('secret',{status:401})),/probe failed/);
 }
});
test('backup retention dry-run, exact private old bundles only, explicit apply',async()=>{
 const root=await mkdtemp(join(tmpdir(),'vn-expiry-'));await chmod(root,0o700);
 try{
  const old=new Date(Date.now()-10*86400000),name='backup-20260101T000000Z-abcdefgh',bundle=join(root,name);
  await mkdir(bundle,{mode:0o700});
  for(const [n,v] of [['SHA256SUMS','a'.repeat(64)+'  database.dump.cms\n'],['database.dump.cms','fake encrypted bundle']]){
   const file=join(bundle,n);await writeFile(file,v,{mode:0o600});await utimes(file,old,old);
  }
  await utimes(bundle,old,old);
  await mkdir(join(root,'unrelated'),{mode:0o700});
  const opts={directory:root,days:7};
  assert.deepEqual(await expireLocalBundles(opts),{eligible:1,removed:0,skipped:1,scope:'local_encrypted_bundles_only'});
  assert.ok((await readdir(root)).includes(name));
  assert.equal((await expireLocalBundles({...opts,apply:true})).removed,1);
  assert.deepEqual(await readdir(root),['unrelated']);
 }finally{await rm(root,{recursive:true,force:true})}
});
