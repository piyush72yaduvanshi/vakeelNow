import {UUID} from '../requests/requests.domain.mjs';
const body={type:'object',additionalProperties:false,required:['id','body','syntheticOnly'],properties:{
 id:{type:'string',pattern:UUID.source.replaceAll('a-f','a-fA-F')},
 body:{type:'string',minLength:1,maxLength:1000},syntheticOnly:{const:true}
}};
export function registerMessageRoutes(app,repo,authenticate){
 const path='/v1/requests/:id/messages';
 app.get(path,{preHandler:authenticate},req=>repo.list(req.identity,req.officeId,req.params.id,req.query));
 app.post(path,{preHandler:authenticate,schema:{body}},async(req,reply)=>{
  const result=await repo.create(req.identity,req.officeId,req.params.id,req.body);
  return reply.code(result.replayed?200:201).send(result);
 });
}
