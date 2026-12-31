import {requireCondition,pageLimit,UUID} from '../requests/requests.domain.mjs';
import {featureVector,vectorLiteral} from './embedding.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
export const requireDocumentAccess=actor=>requireCondition(actor.role==='client'||(actor.role==='advocate'&&actor.verified),403,'ROLE_DENIED','Document access denied.');
export class DocumentRepository {
 constructor(requestRepo,{documentLimit=60,vectorRetrieval=false}={}){this.repo=requestRepo;this.documentLimit=documentLimit;this.vectorRetrieval=vectorRetrieval}
 async list(identity,officeId,query={}){
  const limit=pageLimit(query.limit),after=query.after??null;
  requireCondition(after===null||(typeof after==='string'&&UUID.test(after)),400,'INVALID_CURSOR','Invalid document cursor.');
  return this.repo.transaction(identity,officeId,async(db,actor)=>{
   requireDocumentAccess(actor);
   await consumeActorBudget(db,actor,'documents',this.documentLimit);
   const {rows}=await db.query('SELECT id,title,version FROM approved_documents WHERE office_id=$1 AND approved AND synthetic_only AND ($2::uuid IS NULL OR id>$2::uuid) ORDER BY id LIMIT $3',[officeId,after,limit+1]);
   const documents=rows.slice(0,limit);
   return {documents,nextCursor:rows.length>limit?documents.at(-1).id:null};
  });
 }
 async read(identity,officeId,id){
  return this.repo.transaction(identity,officeId,async(db,actor)=>{
   requireDocumentAccess(actor);
   await consumeActorBudget(db,actor,'documents',this.documentLimit);
   const {rows}=await db.query('SELECT id,title,passage,version FROM approved_documents WHERE office_id=$1 AND id=$2 AND approved AND synthetic_only',[officeId,id]);
   // Return null so unsuccessful lookups still consume budget and reveal no existence.
   return rows[0]||null;
  });
 }
 async search(db,actor,question){
  requireDocumentAccess(actor);
  if(this.vectorRetrieval){
   const vector=featureVector(question);if(!vector)return [];
   // ACL/RLS and lexical match constrain the candidate set before exact
   // nearest-neighbour ranking. No global ANN search or cross-tenant cache.
   const {rows}=await db.query(`WITH allowed AS MATERIALIZED (
      SELECT id,title,passage,version,embedding FROM approved_documents
      WHERE office_id=$1 AND approved AND synthetic_only AND embedding_version='vn-hash-v1'
      AND search_vector @@ plainto_tsquery('english',$2))
      SELECT id,title,passage,version FROM allowed
      WHERE (embedding <=> $3::vector) <= 0.85
      ORDER BY embedding <=> $3::vector,id LIMIT 2`,[actor.officeId,question,vectorLiteral(vector)]);
   return rows;
  }
  const {rows}=await db.query(`SELECT id,title,passage,version FROM approved_documents
   WHERE office_id=$1 AND approved AND synthetic_only
     AND search_vector @@ plainto_tsquery('english',$2)
   ORDER BY ts_rank_cd(search_vector,plainto_tsquery('english',$2)) DESC,id LIMIT 2`,[actor.officeId,question]);
  return rows;
 }
 async semanticSearch(db,actor,vector){
  requireDocumentAccess(actor);
  const {rows}=await db.query(`WITH allowed AS MATERIALIZED (
    SELECT id,title,passage,version,semantic_embedding FROM approved_documents
    WHERE office_id=$1 AND approved AND synthetic_only AND semantic_revision=version)
    SELECT id,title,passage,version FROM allowed
    WHERE (semantic_embedding <=> $2::vector)<=0.55
    ORDER BY semantic_embedding <=> $2::vector,id LIMIT 2`,[actor.officeId,vectorLiteral(vector)]);
  return rows;
 }
 async recheck(db,actor,selected){
  requireDocumentAccess(actor);
  const {rows}=await db.query('SELECT id,title,passage,version FROM approved_documents WHERE office_id=$1 AND id=ANY($2::uuid[]) AND approved AND synthetic_only',[actor.officeId,selected.map(r=>r.id)]);
  return selected.map(s=>rows.find(r=>r.id===s.id&&r.version===s.version&&r.passage===s.passage&&r.title===s.title)).filter(Boolean);
 }

}
