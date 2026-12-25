import { authenticate } from '../../../middleware/oidc-auth.mjs';
import { createSchema,transitionSchema,idSchema } from '../../../validators/request.schemas.mjs';
import { UUID,requireCondition } from './requests.domain.mjs';
export function registerRequestRoutes(app,repo){
app.post('/v1/requests',{preHandler:authenticate,schema:{body:createSchema}},async(req,reply)=>{const r=await repo.create(req.identity,req.officeId,req.body,req.headers['idempotency-key']);return reply.code(r.replayed?200:201).send(r)});
app.get('/v1/requests',{preHandler:authenticate},async(req)=>repo.list(req.identity,req.officeId,req.query));
app.get('/v1/requests/:id',{preHandler:authenticate,schema:{params:idSchema}},async(req)=>{requireCondition(UUID.test(req.params.id),400,'INVALID_ID','Invalid request reference.');return {request:await repo.read(req.identity,req.officeId,req.params.id)}});
app.post('/v1/requests/:id/transitions',{preHandler:authenticate,schema:{params:idSchema,body:transitionSchema}},async(req)=>{requireCondition(UUID.test(req.params.id),400,'INVALID_ID','Invalid request reference.');return {request:await repo.transition(req.identity,req.officeId,req.params.id,req.body)}});
}
