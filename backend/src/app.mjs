import Fastify from 'fastify';
import { ApiError } from './module/tenant/requests/requests.domain.mjs';
import { RequestRepository } from './module/tenant/requests/requests.repository.mjs';
import { registerRequestRoutes } from './module/tenant/requests/requests.routes.mjs';
import {TaskRepository} from './module/tenant/tasks/tasks.repository.mjs';
import {registerTaskRoutes} from './module/tenant/tasks/tasks.routes.mjs';
import {registerAssistantRoutes} from './module/tenant/assistant/assistant.routes.mjs';
import {DocumentRepository} from './module/tenant/documents/documents.repository.mjs';
import {registerDocumentRoutes} from './module/tenant/documents/documents.routes.mjs';
import {registerMetrics} from './middleware/metrics.mjs';
import {createSemanticService} from './module/tenant/assistant/semantic.service.mjs';
export function createStagingApp({pool,authenticate,logLevel='info',maxWaiting=64,assistantLimit=30,documentLimit=60,vectorRetrieval=false,semanticProvider=null,semanticDailyLimit=100,semanticMaxInFlight=4,metricsToken=null}){
const repo=new RequestRepository(pool,{maxWaiting});
const documents=new DocumentRepository(repo,{documentLimit,vectorRetrieval});
const app=Fastify({logger:{level:logLevel,redact:['req.headers.authorization','req.headers.cookie']},bodyLimit:16*1024,requestTimeout:10000,connectionTimeout:10000,disableRequestLogging:true,ajv:{customOptions:{coerceTypes:false,removeAdditional:false,useDefaults:false}}});
app.addHook('onResponse',async (request,reply)=>request.log.info({route:request.routeOptions.url,method:request.method,statusCode:reply.statusCode,responseTime:reply.elapsedTime},'request completed'));
app.addHook('onSend',async(_,reply,payload)=>{
  reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('Referrer-Policy','no-referrer');
  return payload;
});
registerMetrics(app,pool,metricsToken);
app.get('/health/live',async()=>({status:'ok',mode:'synthetic-staging'}));
app.get('/health/ready',async(_,reply)=>{
  try{
    if((pool.waitingCount||0)>=maxWaiting)return reply.code(503).send({status:'not_ready'});
    const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls
      AND to_regclass('public.assistance_requests') IS NOT NULL
      AND to_regclass('public.outbox') IS NOT NULL
      AND to_regclass('public.counsel_tasks') IS NOT NULL
      AND to_regclass('public.counsel_task_events') IS NOT NULL
      AND to_regclass('public.approved_documents') IS NOT NULL
      AND to_regclass('public.document_grants') IS NOT NULL
      AND to_regclass('public.actor_rate_limits') IS NOT NULL
      AND (SELECT count(*)=3 AND bool_and(c.relrowsecurity AND c.relforcerowsecurity) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('approved_documents','document_grants','actor_rate_limits'))
      AND has_table_privilege(current_user,to_regclass('public.approved_documents'),'SELECT')
      AND has_table_privilege(current_user,to_regclass('public.document_grants'),'SELECT')
      AND NOT has_table_privilege(current_user,to_regclass('public.approved_documents'),'INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT has_table_privilege(current_user,to_regclass('public.document_grants'),'INSERT,UPDATE,DELETE,TRUNCATE')
      AND (NOT $1::boolean OR (EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='approved_documents' AND column_name='embedding')))
      AND (NOT $2::boolean OR (to_regclass('public.external_inference_budget') IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='approved_documents' AND column_name='semantic_embedding')))
      AND coalesce(has_function_privilege(current_user,to_regprocedure('public.resolve_request_actor(text,text,uuid)'),'EXECUTE'),false)
      AS ready FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`,[vectorRetrieval,!!semanticProvider]);
    if(rows[0]?.ready===true)return {status:'ready'};
  }catch{/* Keep operational details private. */}
  return reply.code(503).send({status:'not_ready'});
});
registerRequestRoutes(app,repo,authenticate);
registerTaskRoutes(app,new TaskRepository(repo),authenticate);
registerDocumentRoutes(app,documents,authenticate);
const semanticService=semanticProvider?createSemanticService({repo,documents,provider:semanticProvider,dailyLimit:semanticDailyLimit,maxInFlight:semanticMaxInFlight,assistantLimit}):null;
registerAssistantRoutes(app,repo,authenticate,documents,{assistantLimit,semanticService});
app.setErrorHandler((err,req,reply)=>{
  if(err instanceof ApiError){if(err.status===429)reply.header('Retry-After','60');if(err.status===503)reply.header('Retry-After','2');return reply.code(err.status).send({error:{code:err.code,message:err.message,requestId:req.id}});}
  if(err.validation)return reply.code(400).send({error:{code:'VALIDATION_ERROR',message:'Check the provided fields.',requestId:req.id}});
  if(err.statusCode>=400&&err.statusCode<500)return reply.code(err.statusCode).send({error:{code:'BAD_REQUEST',message:'Request rejected.',requestId:req.id}});
  req.log.error({errorCode:err.code||'UNKNOWN'},'request failed');return reply.code(500).send({error:{code:'INTERNAL_ERROR',message:'Unexpected server error.',requestId:req.id}});
});
app.addHook('onClose',async()=>pool.end());
return app;
}
