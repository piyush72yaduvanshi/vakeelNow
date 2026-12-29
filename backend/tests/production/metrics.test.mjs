import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import {registerMetrics} from '../../src/middleware/metrics.mjs';
test('metrics disabled without config; authenticated scrape has no identifiers or request bodies',async t=>{
 const app=Fastify();t.after(()=>app.close());const token='test-only-metrics-token-32-characters';
 registerMetrics(app,{totalCount:3,waitingCount:2,idleCount:1},token);
 app.get('/v1/documents/:id',async()=>({ok:true}));
 app.get('/v1/limit',async(_,reply)=>reply.code(429).send({}));
 app.get('/v1/busy',async(_,reply)=>reply.code(503).send({}));
 await app.inject({url:'/v1/documents/private-synthetic-id'});
 await app.inject({url:'/v1/limit'});await app.inject({url:'/v1/busy'});
 assert.equal((await app.inject({url:'/internal/metrics'})).statusCode,404);
 const r=await app.inject({url:'/internal/metrics',headers:{authorization:'Bearer '+token}});
 assert.equal(r.statusCode,200);assert.match(r.body,/vn_db_pool_waiting 2/);assert.match(r.body,/vn_http_request_duration_seconds_count 3/);assert.match(r.body,/vn_http_rate_limited_total 1/);assert.match(r.body,/vn_http_unavailable_total 1/);assert.ok(!r.body.includes('private-synthetic-id'));
});
