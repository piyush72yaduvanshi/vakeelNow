import test from 'node:test';
import assert from 'node:assert/strict';
import {featureVector} from '../../src/module/tenant/documents/embedding.mjs';
import {RequestRepository} from '../../src/module/tenant/requests/requests.repository.mjs';
import {requireDocumentAccess} from '../../src/module/tenant/documents/documents.repository.mjs';
test('deterministic normalized feature vector; no external embedding calls',()=>{
 const a=featureVector('Scheduling checklist');assert.equal(a.length,128);assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);
 assert.deepEqual(a,featureVector('checklist scheduling'));assert.equal(featureVector('!!!'),null);
});
test('unverified counsel and operators cannot retrieve documents',()=>{
 for(const actor of [{role:'operator'},{role:'advocate',verified:false}])assert.throws(()=>requireDocumentAccess(actor),e=>e.status===403);
 assert.doesNotThrow(()=>requireDocumentAccess({role:'client'}));
});
test('pool queue fails closed and connect errors become retryable 503',async()=>{
 await assert.rejects(new RequestRepository({waitingCount:2},{maxWaiting:2}).transaction({},'x',()=>{}),e=>e.status===503);
 await assert.rejects(new RequestRepository({connect:async()=>{throw Error('private database details')}}).transaction({},'x',()=>{}),e=>e.status===503&&!e.message.includes('private'));
});
