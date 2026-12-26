import {requireCondition} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
import {requireDocumentAccess} from '../documents/documents.repository.mjs';
import {consumeExternalBudget} from './semantic-provider.mjs';
import {deny,isSafeWorkspaceQuestion} from './assistant.service.mjs';
export function createSemanticService({repo,documents,provider,dailyLimit=100,maxInFlight=4,assistantLimit=30}){
 if(!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>10000||!Number.isInteger(maxInFlight)||maxInFlight<1||maxInFlight>32)throw Error('Invalid AI budgets');
 let inFlight=0;
 return async(req)=>{
  requireCondition(req.body.externalInferenceConsent===true,400,'EXTERNAL_CONSENT_REQUIRED','Confirm external processing of fictional text only.');
  requireCondition(inFlight<maxInFlight,503,'AI_BUSY','Synthetic assistant temporarily busy.');
  inFlight++;
  try{
   const admitted=await repo.transaction(req.identity,req.officeId,async(db,actor)=>{
    requireDocumentAccess(actor);
    await consumeActorBudget(db,actor,'assistant',assistantLimit);
    if(!isSafeWorkspaceQuestion(actor,req.body.question))return false;
    await consumeExternalBudget(db,dailyLimit);return true;
   });
   if(!admitted)return deny();
   // Never hold a pool connection during external requests.
   const vector=await provider.embed(req.body.question);
   const rows=await repo.transaction(req.identity,req.officeId,(db,actor)=>documents.semanticSearch(db,actor,vector));
   if(!rows.length)return deny();
   const selection=await provider.select(req.body.question,rows);
   if(!selection.length)return deny();
   // Recheck current ACL and revision after external processing. Fail closed if
   // any selected document has been withdrawn or modified during inference.
   const approved=await repo.transaction(req.identity,req.officeId,(db,actor)=>documents.recheck(db,actor,selection.map(i=>rows[i])));
   if(approved.length!==selection.length)return deny();
   return {mode:'semantic-llm-selected-excerpts',answer:approved.map(r=>r.passage).join('\n\n'),sources:approved.map(r=>({id:r.id,title:r.title,version:r.version})),abstained:false};
  }finally{inFlight--}
 };
}
