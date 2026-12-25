import {answerWorkspaceQuestion} from './assistant.service.mjs';
import {requireCondition} from '../requests/requests.domain.mjs';
export function registerAssistantRoutes(app,repo,authenticate){
 app.post('/v1/assistant/query',{preHandler:authenticate,schema:{body:{type:'object',additionalProperties:false,required:['question','syntheticOnly'],properties:{question:{type:'string',minLength:3,maxLength:500},syntheticOnly:{const:true}}}}},req=>repo.transaction(req.identity,req.officeId,async(_,actor)=>{
   requireCondition(actor.role!=='advocate'||actor.verified,403,'VERIFICATION_PENDING','Advocate review pending.');
   return answerWorkspaceQuestion(actor,req.body.question);
 }));
}
