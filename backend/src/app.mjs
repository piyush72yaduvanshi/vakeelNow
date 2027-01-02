import Fastify from 'fastify';
import { ApiError } from './module/tenant/requests/requests.domain.mjs';
import { RequestRepository } from './module/tenant/requests/requests.repository.mjs';
import { registerRequestRoutes } from './module/tenant/requests/requests.routes.mjs';
import {TaskRepository} from './module/tenant/tasks/tasks.repository.mjs';
import {registerTaskRoutes} from './module/tenant/tasks/tasks.routes.mjs';
import {registerAssistantRoutes} from './module/tenant/assistant/assistant.routes.mjs';
import {DocumentRepository} from './module/tenant/documents/documents.repository.mjs';
import {registerDocumentRoutes} from './module/tenant/documents/documents.routes.mjs';
import {MessageRepository} from './module/tenant/messages/messages.repository.mjs';
import {registerMessageRoutes} from './module/tenant/messages/messages.routes.mjs';
import {SupportRepository} from './module/tenant/support/support.repository.mjs';
import {registerSupportRoutes} from './module/tenant/support/support.routes.mjs';
import {registerActivityRoutes} from './module/tenant/activity/activity.routes.mjs';
import {registerAccountRoutes} from './module/tenant/account/account.routes.mjs';
import {registerMatterDocumentRoutes} from './module/tenant/matter-documents/matter-documents.routes.mjs';
import {registerUploadRoutes} from './module/tenant/uploads/uploads.routes.mjs';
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
      AND to_regclass('public.matter_messages') IS NOT NULL
      AND has_table_privilege(current_user,to_regclass('public.matter_messages'),'SELECT')
      AND has_table_privilege(current_user,to_regclass('public.matter_messages'),'INSERT')
      AND NOT has_table_privilege(current_user,to_regclass('public.matter_messages'),'UPDATE,DELETE,TRUNCATE')
      AND (SELECT count(*)=2 AND bool_and(has_table_privilege(current_user,c.oid,'SELECT') AND has_table_privilege(current_user,c.oid,'INSERT') AND NOT has_table_privilege(current_user,c.oid,'UPDATE,DELETE,TRUNCATE'))
       FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('support_tickets','support_resolutions'))
      AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='request_events' AND policyname='request_events_participant_read')
      AND has_column_privilege(current_user,to_regclass('public.request_events'),'kind','SELECT')
      AND NOT has_column_privilege(current_user,to_regclass('public.request_events'),'actor_id','SELECT')
      AND NOT has_table_privilege(current_user,to_regclass('public.request_events'),'UPDATE,DELETE,TRUNCATE')
      AND has_table_privilege(current_user,to_regclass('public.matter_documents'),'SELECT')
      AND has_table_privilege(current_user,to_regclass('public.matter_documents'),'INSERT')
      AND has_column_privilege(current_user,to_regclass('public.matter_documents'),'content','UPDATE')
      AND has_column_privilege(current_user,to_regclass('public.matter_documents'),'withdrawn_at','UPDATE')
      AND NOT has_table_privilege(current_user,to_regclass('public.matter_documents'),'UPDATE,DELETE,TRUNCATE')
      AND NOT EXISTS(SELECT 1 FROM unnest(ARRAY['office_id','matter_id','id','author_id','title','synthetic_only','created_at']) AS a(col) WHERE has_column_privilege(current_user,to_regclass('public.matter_documents'),a.col,'UPDATE'))
      AND has_table_privilege(current_user,to_regclass('public.activity_read_receipts'),'SELECT')
      AND has_table_privilege(current_user,to_regclass('public.activity_read_receipts'),'INSERT')
      AND NOT has_table_privilege(current_user,to_regclass('public.activity_read_receipts'),'UPDATE,DELETE,TRUNCATE')
      AND has_column_privilege(current_user,to_regclass('public.matter_uploads'),'filename','SELECT')
      AND has_column_privilege(current_user,to_regclass('public.matter_uploads'),'scan_state','SELECT')
      AND has_column_privilege(current_user,to_regclass('public.matter_uploads'),'approved_at','SELECT')
      AND NOT has_column_privilege(current_user,to_regclass('public.matter_uploads'),'payload','SELECT')
      AND has_column_privilege(current_user,to_regclass('public.matter_uploads'),'payload','UPDATE')
      AND NOT has_table_privilege(current_user,to_regclass('public.matter_uploads'),'UPDATE,DELETE,TRUNCATE')
      AND NOT EXISTS(SELECT 1 FROM unnest(ARRAY['office_id','matter_id','id','author_id','filename','media_type','byte_size','sha256','created_at','expires_at','synthetic_only','scan_state','scan_attempts','scan_due','scanned_at','approved_at']) AS a(col) WHERE has_column_privilege(current_user,to_regclass('public.matter_uploads'),a.col,'UPDATE'))
      AND NOT coalesce(has_function_privilege(current_user,to_regprocedure('public.expire_matter_uploads(integer)'),'EXECUTE'),false)
      AND to_regprocedure('public.purge_withdrawn_synthetic_artifacts(integer)') IS NOT NULL
      AND NOT coalesce(has_function_privilege(current_user,to_regprocedure('public.purge_withdrawn_synthetic_artifacts(integer)'),'EXECUTE'),false)
      AND NOT has_any_column_privilege(current_user,to_regclass('public.synthetic_notification_jobs'),'SELECT,INSERT,UPDATE')
      AND NOT has_table_privilege(current_user,to_regclass('public.synthetic_notification_jobs'),'DELETE,TRUNCATE')
      AND (SELECT count(*)=11 AND bool_and(c.relrowsecurity AND c.relforcerowsecurity) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('approved_documents','document_grants','actor_rate_limits','matter_messages','support_tickets','support_resolutions','request_events','matter_documents','activity_read_receipts','matter_uploads','synthetic_notification_jobs'))
      AND has_table_privilege(current_user,to_regclass('public.approved_documents'),'SELECT')
      AND has_table_privilege(current_user,to_regclass('public.document_grants'),'SELECT')
      AND NOT has_table_privilege(current_user,to_regclass('public.approved_documents'),'INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT has_table_privilege(current_user,to_regclass('public.document_grants'),'INSERT,UPDATE,DELETE,TRUNCATE')
      AND (NOT $1::boolean OR (EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='approved_documents' AND column_name='embedding')))
      AND (NOT $2::boolean OR (to_regclass('public.external_inference_budget') IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='approved_documents' AND column_name='semantic_embedding')))
      AND coalesce(has_function_privilege(current_user,to_regprocedure('public.resolve_request_actor(text,text,uuid)'),'EXECUTE'),false)
      AND coalesce(has_function_privilege(current_user,to_regprocedure('public.suspend_own_membership(text,text,uuid)'),'EXECUTE'),false)
      AND EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='membership_access_events' AND c.relrowsecurity AND c.relforcerowsecurity)
      AND NOT has_table_privilege(current_user,to_regclass('public.membership_access_events'),'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AS ready FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`,[vectorRetrieval,!!semanticProvider]);
    if(rows[0]?.ready===true)return {status:'ready'};
  }catch{/* Keep operational details private. */}
  return reply.code(503).send({status:'not_ready'});
});
app.get('/v1/me',{preHandler:authenticate},req=>repo.transaction(req.identity,req.officeId,async(_db,actor)=>({
 userId:actor.userId,officeId:actor.officeId,role:actor.role,verified:actor.verified,mode:'synthetic-staging',
 capabilities:{requests:actor.role!=='advocate'||actor.verified,createRequest:actor.role==='client',
  workboard:actor.role==='advocate'&&actor.verified,documents:actor.role==='client'||(actor.role==='advocate'&&actor.verified),
  assistant:actor.role!=='advocate'||actor.verified,
  messages:actor.role==='client'||(actor.role==='advocate'&&actor.verified),support:true,activity:true,suspendAccount:actor.role!=='operator',resolveSupport:actor.role==='operator'}
})));
registerRequestRoutes(app,repo,authenticate);
registerMessageRoutes(app,new MessageRepository(repo),authenticate);
registerMatterDocumentRoutes(app,repo,authenticate);
registerUploadRoutes(app,repo,authenticate);
registerSupportRoutes(app,new SupportRepository(repo),authenticate);
registerActivityRoutes(app,repo,authenticate);
registerAccountRoutes(app,pool,authenticate,{maxWaiting});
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
