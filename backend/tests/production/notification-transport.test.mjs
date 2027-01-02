import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyntheticNotificationTransport} from '../../src/module/operations/notifications/synthetic-transport.mjs';
const event={eventId:'00000000-0000-4000-8000-000000000001',channel:'email',eventType:'confirmed',version:3};
test('synthetic notification transport is loopback only, no redirect and exact acknowledgment',async()=>{
 for(const url of ['https://example.invalid/deliver','http://localhost:8080/deliver','http://127.0.0.1:8080/other','http://u:p@127.0.0.1:8080/deliver','http://127.0.0.1:8080/deliver?x=y'])assert.throws(()=>createSyntheticNotificationTransport(url));
 let call;
 const transport=createSyntheticNotificationTransport('http://127.0.0.1:8080/deliver',async(url,options)=>{call={url,options};return new Response(null,{status:204,headers:{'X-Synthetic-Ack':event.eventId+':email'}})});
 await transport.send(event);
 assert.equal(call.options.redirect,'error');assert.deepEqual(JSON.parse(call.options.body),{...event,syntheticOnly:true});
 assert.equal(call.options.headers['Idempotency-Key'],event.eventId+':email');
 await assert.rejects(createSyntheticNotificationTransport('http://127.0.0.1:8080/deliver',async()=>new Response(null,{status:204})).send(event));
 await assert.rejects(createSyntheticNotificationTransport('http://127.0.0.1:8080/deliver',async()=>new Response(null,{status:503})).send(event));
});
