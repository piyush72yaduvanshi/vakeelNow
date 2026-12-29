import {timingSafeEqual,createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest();
const bounds=[50,100,250,500,1000,2500,5000,10000];
export function registerMetrics(app,pool,token){
 if(!token)return;
 if(typeof token!=='string'||token.length<32)throw Error('Metrics token must be at least 32 characters.');
 const digest=hash('Bearer '+token),counts=new Map(),buckets=bounds.map(()=>0);let total=0,sum=0,limited=0,busy=0;
 app.addHook('onResponse',async(req,reply)=>{
  if(!req.routeOptions.url?.startsWith('/v1/'))return;
  const status=Math.floor(reply.statusCode/100)+'xx';counts.set(status,(counts.get(status)||0)+1);
  if(reply.statusCode===429)limited++;if(reply.statusCode===503)busy++;
  const ms=reply.elapsedTime;total++;sum+=ms/1000;
  bounds.forEach((b,i)=>{if(ms<=b)buckets[i]++});
 });
 app.get('/internal/metrics',async(req,reply)=>{
  const auth=req.headers.authorization;
  if(typeof auth!=='string'||auth.length>1024||!timingSafeEqual(digest,hash(auth)))return reply.code(404).send({error:'Not found.'});
  const lines=['# TYPE vn_http_responses_total counter',...[...counts].sort().map(([status,n])=>'vn_http_responses_total{status_class="'+status+'"} '+n),
   '# TYPE vn_http_request_duration_seconds histogram',...bounds.map((b,i)=>'vn_http_request_duration_seconds_bucket{le="'+b/1000+'"} '+buckets[i]),
   'vn_http_request_duration_seconds_bucket{le="+Inf"} '+total,'vn_http_request_duration_seconds_sum '+sum,'vn_http_request_duration_seconds_count '+total,
   '# TYPE vn_http_rate_limited_total counter','vn_http_rate_limited_total '+limited,'# TYPE vn_http_unavailable_total counter','vn_http_unavailable_total '+busy,
   '# TYPE vn_db_pool_total gauge','vn_db_pool_total '+(pool.totalCount||0),'# TYPE vn_db_pool_waiting gauge','vn_db_pool_waiting '+(pool.waitingCount||0),
   '# TYPE vn_db_pool_idle gauge','vn_db_pool_idle '+(pool.idleCount||0)];
  return reply.type('text/plain; version=0.0.4; charset=utf-8').send(lines.join('\n')+'\n');
 });
}
