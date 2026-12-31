import {UUID} from '../requests/requests.domain.mjs';
import {SUPPORT_CATEGORIES} from './support.repository.mjs';
const schema=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const id={type:'string',pattern:UUID.source.replaceAll('a-f','a-fA-F')};
const create=schema({id,category:{enum:SUPPORT_CATEGORIES},body:{type:'string',minLength:5,maxLength:600},syntheticOnly:{const:true}},['id','category','body','syntheticOnly']);
const resolve=schema({response:{type:'string',minLength:3,maxLength:600},syntheticOnly:{const:true}},['response','syntheticOnly']);
export function registerSupportRoutes(app,repo,authenticate){
 app.get('/v1/admin/requests/:id/audit',{preHandler:authenticate},req=>repo.audit(req.identity,req.officeId,req.params.id,req.query));
 app.get('/v1/support/tickets',{preHandler:authenticate},req=>repo.list(req.identity,req.officeId,req.query));
 app.post('/v1/support/tickets',{preHandler:authenticate,schema:{body:create}},async(req,reply)=>{
  const result=await repo.create(req.identity,req.officeId,req.body);
  return reply.code(result.replayed?200:201).send(result);
 });
 app.post('/v1/support/tickets/:id/resolve',{preHandler:authenticate,schema:{body:resolve}},req=>repo.resolve(req.identity,req.officeId,req.params.id,req.body));
}
