import Fastify from 'fastify';
import { ApiError } from './module/tenant/requests/requests.domain.mjs';
import { RequestRepository } from './module/tenant/requests/requests.repository.mjs';
import { registerRequestRoutes } from './module/tenant/requests/requests.routes.mjs';
import {TaskRepository} from './module/tenant/tasks/tasks.repository.mjs';
import {registerTaskRoutes} from './module/tenant/tasks/tasks.routes.mjs';
import {registerAssistantRoutes} from './module/tenant/assistant/assistant.routes.mjs';
export function createStagingApp({pool,authenticate,logLevel='info'}){
const repo=new RequestRepository(pool);
const app=Fastify({logger:{level:logLevel,redact:['req.headers.authorization','req.headers.cookie']},bodyLimit:16*1024,requestTimeout:10000,connectionTimeout:10000,disableRequestLogging:true,ajv:{customOptions:{coerceTypes:false,removeAdditional:false,useDefaults:false}}});
app.addHook('onResponse',async (request,reply)=>request.log.info({route:request.routeOptions.url,method:request.method,statusCode:reply.statusCode,responseTime:reply.elapsedTime},'request completed'));
app.addHook('onSend',async(_,reply,payload)=>{
  reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('Referrer-Policy','no-referrer');
  return payload;
});
app.get('/health/live',async()=>({status:'ok',mode:'synthetic-staging'}));
app.get('/health/ready',async(_,reply)=>{
  try{
    const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls
      AND to_regclass('public.assistance_requests') IS NOT NULL
      AND to_regclass('public.outbox') IS NOT NULL
      AND to_regclass('public.counsel_tasks') IS NOT NULL
      AND to_regclass('public.counsel_task_events') IS NOT NULL
      AND coalesce(has_function_privilege(current_user,to_regprocedure('public.resolve_request_actor(text,text,uuid)'),'EXECUTE'),false)
      AS ready FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`);
    if(rows[0]?.ready===true)return {status:'ready'};
  }catch{/* Keep operational details private. */}
  return reply.code(503).send({status:'not_ready'});
});
registerRequestRoutes(app,repo,authenticate);
registerTaskRoutes(app,new TaskRepository(repo),authenticate);
registerAssistantRoutes(app,repo,authenticate);
app.setErrorHandler((err,req,reply)=>{
  if(err instanceof ApiError)return reply.code(err.status).send({error:{code:err.code,message:err.message,requestId:req.id}});
  if(err.validation)return reply.code(400).send({error:{code:'VALIDATION_ERROR',message:'Check the provided fields.',requestId:req.id}});
  if(err.statusCode>=400&&err.statusCode<500)return reply.code(err.statusCode).send({error:{code:'BAD_REQUEST',message:'Request rejected.',requestId:req.id}});
  req.log.error({errorCode:err.code||'UNKNOWN'},'request failed');return reply.code(500).send({error:{code:'INTERNAL_ERROR',message:'Unexpected server error.',requestId:req.id}});
});
app.addHook('onClose',async()=>pool.end());
return app;
}
