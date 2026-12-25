import test from 'node:test';
import assert from 'node:assert/strict';
import { RequestRepository } from '../../src/module/tenant/requests/requests.repository.mjs';
import { digestRequest } from '../../src/module/tenant/requests/requests.domain.mjs';
const office='00000000-0000-4000-8000-000000000001',client='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003';
const identity={issuer:'https://fictional.example',subject:'synthetic-user'};
const input={service:'court_day',court:'Fictional Court',hearingDate:'2027-01-12',summary:'Fictional hearing context.',consent:true,syntheticOnly:true};
const row={id,office_id:office,client_id:client,advocate_id:null,status:'submitted',version:1,created_at:new Date(),scope:''};
function simulate(handler){
 const queries=[];let released=false;
 const db={async query(sql,params=[]){queries.push({sql,params});if(sql.includes('resolve_request_actor('))return {rowCount:1,rows:[{user_id:client,role:'client',advocate_verified:false}]};return handler(sql,params)??{rowCount:0,rows:[]}},release(){released=true}};
 return {repo:new RequestRepository({connect:async()=>db}),queries,released:()=>released};
}
test('create commits idempotency, matter, audit and outbox together',async()=>{
 const s=simulate((sql,params)=>{
  if(sql.startsWith('SELECT payload_digest'))return {rows:[{payload_digest:digestRequest(input),request_id:null}]};
  if(sql.startsWith('INSERT INTO assistance_requests'))return {rows:[{...row,id:params[0]}]};
 });
 const result=await s.repo.create(identity,office,input,'demo-1234');
 assert.equal(result.replayed,false);
 assert.ok(s.queries.some(x=>x.sql.includes("set_config('vakeelnow.office_id'")));
 assert.ok(s.queries.some(x=>x.sql.startsWith('INSERT INTO request_events')));
 assert.ok(s.queries.some(x=>x.sql.startsWith('INSERT INTO outbox')));
 assert.equal(s.queries.at(-1).sql,'COMMIT');assert.equal(s.released(),true);
});
test('idempotency replay does not create second request or event',async()=>{
 const s=simulate(sql=>{
  if(sql.startsWith('SELECT payload_digest'))return {rows:[{payload_digest:digestRequest(input),request_id:id}]};
  if(sql.startsWith('SELECT id,office_id'))return {rows:[row]};
 });
 assert.equal((await s.repo.create(identity,office,input,'demo-1234')).replayed,true);
 assert.ok(!s.queries.some(x=>x.sql.startsWith('INSERT INTO assistance_requests')||x.sql.startsWith('INSERT INTO outbox')));
 assert.equal(s.queries.at(-1).sql,'COMMIT');
});
test('different payload under same idempotency key rolls back',async()=>{
 const s=simulate(sql=>sql.startsWith('SELECT payload_digest')?{rows:[{payload_digest:'different',request_id:id}]}:undefined);
 await assert.rejects(()=>s.repo.create(identity,office,input,'demo-1234'),e=>e.code==='IDEMPOTENCY_CONFLICT');
 assert.equal(s.queries.at(-1).sql,'ROLLBACK');assert.equal(s.released(),true);
});
