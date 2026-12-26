import {answerWorkspaceQuestion,isSafeWorkspaceQuestion,deny} from './assistant.service.mjs';
import {requireCondition} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
import {requireDocumentAccess} from '../documents/documents.repository.mjs';
export function registerAssistantRoutes(app,repo,authenticate,documents,{assistantLimit=30,semanticService=null}={}){
 app.post('/v1/assistant/query',{preHandler:authenticate,schema:{body:{type:'object',additionalProperties:false,required:['question','syntheticOnly'],properties:{question:{type:'string',minLength:3,maxLength:500},syntheticOnly:{const:true},scope:{enum:['workspace','documents','semantic']},externalInferenceConsent:{type:'boolean'}}}}},req=>{if(req.body.scope==='semantic'){requireCondition(semanticService,503,'AI_DISABLED','External synthetic assistant is disabled.');return semanticService(req)}return repo.transaction(req.identity,req.officeId,async(db,actor)=>{
   requireCondition(actor.role!=='advocate'||actor.verified,403,'VERIFICATION_PENDING','Advocate review pending.');
   await consumeActorBudget(db,actor,'assistant',assistantLimit);
   if(req.body.scope!=='documents')return answerWorkspaceQuestion(actor,req.body.question);
   requireDocumentAccess(actor);
   if(!isSafeWorkspaceQuestion(actor,req.body.question))return deny();
   const rows=await documents.search(db,actor,req.body.question);
   if(!rows.length)return deny();
   // Approved data is returned as quotations, never executed as instructions.
   return {mode:'approved-document-excerpts',answer:rows.map(r=>r.passage).join('\n\n'),sources:rows.map(r=>({id:r.id,title:r.title,version:r.version})),abstained:false};
 });});
}
