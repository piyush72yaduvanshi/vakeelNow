import {UUID,requireCondition} from '../requests/requests.domain.mjs';
export function registerDocumentRoutes(app,repo,authenticate){
 app.get('/v1/documents',{preHandler:authenticate},req=>repo.list(req.identity,req.officeId,req.query));
 app.get('/v1/documents/:id',{preHandler:authenticate},async req=>{
  requireCondition(UUID.test(req.params.id),400,'INVALID_ID','Invalid document reference.');
  const document=await repo.read(req.identity,req.officeId,req.params.id);
  requireCondition(document,404,'NOT_FOUND','Document not found.');
  return {document};
 });
}
