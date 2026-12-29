import {UUID,requireCondition} from '../requests/requests.domain.mjs';
import {taskPriorities,taskStatuses} from './tasks.domain.mjs';
const object=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const id={type:'string',pattern:UUID.source.replaceAll('a-f','a-fA-F')};
const create=object({id,matterId:id,title:{type:'string',minLength:3,maxLength:120},priority:{enum:taskPriorities},dueDate:{type:['string','null'],maxLength:10},syntheticOnly:{const:true}},['id','matterId','title','priority','syntheticOnly']);
const move=object({status:{enum:taskStatuses},version:{type:'integer',minimum:1}},['status','version']);
export function registerTaskRoutes(app,repo,authenticate){
 app.get('/v1/tasks',{preHandler:authenticate},req=>repo.list(req.identity,req.officeId,req.query.limit));
 app.post('/v1/tasks',{preHandler:authenticate,schema:{body:create}},async(req,reply)=>{const r=await repo.create(req.identity,req.officeId,req.body);return reply.code(r.replayed?200:201).send(r)});
 app.post('/v1/tasks/:id/transitions',{preHandler:authenticate,schema:{body:move}},req=>{requireCondition(UUID.test(req.params.id),400,'INVALID_ID','Invalid task reference.');return repo.move(req.identity,req.officeId,req.params.id,req.body)});
}
