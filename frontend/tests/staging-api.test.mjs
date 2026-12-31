import test from 'node:test';
import assert from 'node:assert/strict';
import {StagingApi} from '../staging/api.js';
const office='00000000-0000-4000-8000-000000000001';
test('private staging client uses same-origin bearer and never follows redirects or stores credentials',async()=>{
 let call;const api=new StagingApi({token:'fictional-token',office,fetchImpl:async(path,opts)=>{call={path,opts};return new Response(JSON.stringify({mode:'synthetic-staging'}))}});
 assert.equal((await api.call('/v1/me')).mode,'synthetic-staging');
 assert.equal(call.path,'/v1/me');assert.equal(call.opts.headers['X-Office-Id'],office);
 assert.equal(call.opts.headers.Authorization,'Bearer fictional-token');assert.equal(call.opts.redirect,'error');assert.equal(call.opts.cache,'no-store');assert.equal(call.opts.credentials,'omit');
 await assert.rejects(api.call('https://example.invalid/v1/me'),/Invalid/);
 await assert.rejects(api.call('/v1/../me'),/Invalid/);
 api.disconnect();await assert.rejects(api.call('/v1/me'),/Connect first/);
});
test('expired session clears the token and stops additional network requests',async()=>{
 let requests=0;const api=new StagingApi({office,token:'fictional',fetchImpl:async()=>{requests++;return new Response('',{status:401})}});
 await assert.rejects(api.call('/v1/me'),/expired/);await assert.rejects(api.call('/v1/me'),/Connect first/);assert.equal(requests,1);
});
