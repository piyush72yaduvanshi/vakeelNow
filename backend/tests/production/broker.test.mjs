import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createRabbitPublisher,validateBrokerUrl,queueName} from '../../src/module/operations/outbox/rabbit-publisher.mjs';
import {dispatchOne} from '../../src/module/operations/outbox/broker.repository.mjs';
const event={eventId:'00000000-0000-4000-8000-000000000001',version:1,type:'submitted'};
test('broker publisher requires TLS and persistent confirmed minimal events; rejects unroutable messages',async()=>{
 assert.throws(()=>validateBrokerUrl('amqp://u:p@public.invalid'),/TLS/);
 assert.throws(()=>validateBrokerUrl('amqp://u:p@127.0.0.1'),/TLS/);
 const channel=new EventEmitter();let unroutable=false;
 channel.assertQueue=async(name,opts)=>{assert.equal(name,queueName);assert.equal(opts.durable,true)};
 channel.sendToQueue=(queue,payload,props,cb)=>{
  assert.equal(queue,queueName);assert.equal(props.persistent,true);assert.equal(props.mandatory,true);assert.equal(props.messageId,event.eventId);
  assert.deepEqual(JSON.parse(payload),{schemaVersion:1,syntheticOnly:true,...event});
  if(unroutable)channel.emit('return',{properties:{messageId:event.eventId}});
  cb(null);
 };
 const connection=new EventEmitter();connection.createConfirmChannel=async()=>channel;connection.close=async()=>{};
 const p=await createRabbitPublisher({url:'amqps://u:p@synthetic.invalid',connect:async()=>connection});
 await p.publish(event);unroutable=true;await assert.rejects(p.publish(event),/Unroutable/);
 await assert.rejects(p.publish(event),/unavailable/);await p.close();
});
test('broker dispatch does not mark delivery when publish fails',async()=>{
 const sql=[];const db={async query(q){sql.push(q);if(q.startsWith('SELECT event_id'))return {rows:[{event_id:event.eventId,request_version:1,event_type:'submitted'}]};return {rowCount:1}},release(){}};
 await assert.rejects(dispatchOne({connect:async()=>db},{publish:async()=>{throw Error('synthetic nack')}}),/nack/);
 assert.ok(sql.includes('ROLLBACK'));assert.ok(!sql.some(q=>q.startsWith('UPDATE')));
});
