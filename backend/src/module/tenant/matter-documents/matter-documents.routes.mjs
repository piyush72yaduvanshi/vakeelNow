import {requireCondition,UUID,pageLimit,decodeCursor,encodeCursor} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
const idSchema={type:'string',pattern:UUID.source.replaceAll('a-f','a-fA-F')};
const body=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const fields='id,matter_id,author_id,title,created_at,withdrawn_at';
const path='/v1/requests/:id/documents';
export function registerMatterDocumentRoutes(app,repo,authenticate){
 const access=(req,work)=>repo.transaction(req.identity,req.officeId,async(db,actor)=>{
  const id=req.params.id;
  requireCondition(UUID.test(id),400,'INVALID_ID','Invalid matter reference.');
  requireCondition(actor.role==='client'||(actor.role==='advocate'&&actor.verified),404,'NOT_FOUND','Matter not found.');
  const matter=(await db.query(`SELECT status FROM assistance_requests WHERE office_id=$1 AND id=$2 AND advocate_id IS NOT NULL
   AND (($3='client' AND client_id=$4) OR ($3='advocate' AND advocate_id=$4)) FOR SHARE`,[actor.officeId,id,actor.role,actor.userId])).rows[0];
  requireCondition(matter,404,'NOT_FOUND','Matter not found.');
  await consumeActorBudget(db,actor,'matter_documents',60);
  return work(db,actor,matter);
 });
 app.get(path,{preHandler:authenticate},req=>{
  const limit=pageLimit(req.query.limit),cursor=decodeCursor(req.query.cursor);
  return access(req,async db=>{
   const args=[req.officeId,req.params.id];let where='office_id=$1 AND matter_id=$2';
   if(cursor){args.push(cursor.time,cursor.id);where+=' AND (created_at,id)<($3::timestamptz,$4::uuid)'}
   args.push(limit+1);
   const rows=(await db.query('SELECT '+fields+' FROM matter_documents WHERE '+where+' ORDER BY created_at DESC,id DESC LIMIT $'+args.length,args)).rows;
   const documents=rows.slice(0,limit);return {documents,nextCursor:rows.length>limit?encodeCursor(documents.at(-1)):null};
  });
 });
 app.get(path+'/:documentId',{preHandler:authenticate},req=>access(req,async db=>{
  requireCondition(UUID.test(req.params.documentId),400,'INVALID_ID','Invalid document reference.');
  const document=(await db.query('SELECT '+fields+',content FROM matter_documents WHERE office_id=$1 AND matter_id=$2 AND id=$3 AND withdrawn_at IS NULL',[req.officeId,req.params.id,req.params.documentId])).rows[0];
  requireCondition(document,404,'NOT_FOUND','Document not found.');return {document};
 }));
 app.post(path,{preHandler:authenticate,schema:{body:body({id:idSchema,title:{type:'string',minLength:1,maxLength:120},content:{type:'string',minLength:1,maxLength:8192},syntheticOnly:{const:true}},['id','title','content','syntheticOnly'])}},async(req,reply)=>{
  const result=await access(req,async(db,actor,matter)=>{
   const {id}=req.body,title=req.body.title.trim(),content=req.body.content.trim();
   requireCondition(title&&content&&Buffer.byteLength(content,'utf8')<=8192&&!content.includes('\0')&&!title.includes('\0'),400,'INVALID_INPUT','Use bounded fictional plain text only.');
   const args=[req.officeId,req.params.id,id];
   // A per-document transaction lock ensures concurrent create/retry/withdraw are serialized.
   await db.query("SELECT pg_advisory_xact_lock(17285007,hashtext($1::uuid::text||$2::uuid::text||$3::uuid::text))",args);
   const previous=(await db.query('SELECT '+fields+',content FROM matter_documents WHERE office_id=$1 AND matter_id=$2 AND id=$3',args)).rows[0];
   if(previous){requireCondition(previous.author_id===actor.userId&&previous.title===title&&previous.content===content&&!previous.withdrawn_at,409,'DOCUMENT_CONFLICT','Document reference already used.');const {content:_,...document}=previous;return {document,replayed:true}}
   requireCondition(['proposed','confirmed'].includes(matter.status),409,'MATTER_CLOSED','Document creation is closed.');
   const document=(await db.query('INSERT INTO matter_documents(office_id,matter_id,id,author_id,title,content) VALUES($1,$2,$3,$4,$5,$6) RETURNING '+fields,[...args,actor.userId,title,content])).rows[0];
   return {document,replayed:false};
  });
  return reply.code(result.replayed?200:201).send(result);
 });
 app.post(path+'/:documentId/withdraw',{preHandler:authenticate,schema:{body:body({confirm:{const:true},syntheticOnly:{const:true}},['confirm','syntheticOnly'])}},req=>access(req,async(db,actor)=>{
  requireCondition(UUID.test(req.params.documentId),400,'INVALID_ID','Invalid document reference.');
  const args=[req.officeId,req.params.id,req.params.documentId];
  await db.query("SELECT pg_advisory_xact_lock(17285007,hashtext($1::uuid::text||$2::uuid::text||$3::uuid::text))",args);
  const old=(await db.query('SELECT '+fields+' FROM matter_documents WHERE office_id=$1 AND matter_id=$2 AND id=$3',args)).rows[0];
  requireCondition(old&&old.author_id===actor.userId,404,'NOT_FOUND','Document not found.');
  if(old.withdrawn_at)return {document:old,replayed:true};
  const document=(await db.query('UPDATE matter_documents SET content=NULL,withdrawn_at=clock_timestamp() WHERE office_id=$1 AND matter_id=$2 AND id=$3 RETURNING '+fields,args)).rows[0];
  requireCondition(document,409,'DOCUMENT_CONFLICT','Refresh document.');return {document,replayed:false};
 }));
}
