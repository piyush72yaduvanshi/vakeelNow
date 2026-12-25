import Fastify from 'fastify';
import pg from 'pg';
import { env,required,max } from './config/environment.mjs';
import { ApiError } from './module/tenant/requests/requests.domain.mjs';
import { RequestRepository } from './module/tenant/requests/requests.repository.mjs';
import { registerRequestRoutes } from './module/tenant/requests/requests.routes.mjs';
const pool=new pg.Pool({connectionString:required('DATABASE_URL'),max,connectionTimeoutMillis:2000,idleTimeoutMillis:30000});
const repo=new RequestRepository(pool);
const app=Fastify({logger:{level:env.LOG_LEVEL||'info',redact:['req.headers.authorization','req.headers.cookie']},bodyLimit:16*1024,requestTimeout:10000,connectionTimeout:10000,disableRequestLogging:true});
app.addHook('onResponse',async (request,reply)=>request.log.info({route:request.routeOptions.url,method:request.method,statusCode:reply.statusCode,responseTime:reply.elapsedTime},'request completed'));
app.addHook('onSend',async(_,reply,payload)=>{
  reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('Referrer-Policy','no-referrer');
  return payload;
});
app.get('/health/live',async()=>({status:'ok',mode:'synthetic-staging'}));
app.get('/health/ready',async(_,reply)=>{try{await pool.query('SELECT 1');return {status:'ready'}}catch{return reply.code(503).send({status:'not_ready'})}});
registerRequestRoutes(app,repo);
app.setErrorHandler((err,req,reply)=>{
  if(err instanceof ApiError)return reply.code(err.status).send({error:{code:err.code,message:err.message,requestId:req.id}});
  if(err.validation)return reply.code(400).send({error:{code:'VALIDATION_ERROR',message:'Check the provided fields.',requestId:req.id}});
  if(err.statusCode>=400&&err.statusCode<500)return reply.code(err.statusCode).send({error:{code:'BAD_REQUEST',message:'Request rejected.',requestId:req.id}});
  req.log.error({errorCode:err.code||'UNKNOWN'},'request failed');return reply.code(500).send({error:{code:'INTERNAL_ERROR',message:'Unexpected server error.',requestId:req.id}});
});
app.addHook('onClose',async()=>pool.end());
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>app.close().catch(()=>process.exitCode=1));
await app.listen({host:env.HOST||'127.0.0.1',port:Number(env.PORT||3001)});
