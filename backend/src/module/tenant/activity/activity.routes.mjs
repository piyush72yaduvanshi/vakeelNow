import {requireCondition,pageLimit,UUID} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
// The inbox deliberately returns metadata only, and is not an external delivery service.
export function registerActivityRoutes(app,repo,authenticate){
 app.get('/v1/activity',{preHandler:authenticate},req=>{
  const limit=pageLimit(req.query.limit);
  return repo.transaction(req.identity,req.officeId,async(db,actor)=>{
   requireCondition(['client','advocate','operator'].includes(actor.role),403,'ROLE_DENIED','Access denied.');
   await consumeActorBudget(db,actor,'activity',60);
   // Bounded sets first; do not sort all events in JavaScript.
   const rows=(await db.query(`WITH request_items AS (
     SELECT 'matter'::text AS kind,request_id AS reference_id,kind AS event,request_version AS version,created_at
     FROM request_events WHERE office_id=$1
     ORDER BY created_at DESC,request_id,request_version DESC LIMIT $2
    ), ticket_items AS (
     SELECT 'support'::text AS kind,ticket_id AS reference_id,'resolved'::text AS event,1 AS version,resolved_at AS created_at
     FROM support_resolutions WHERE office_id=$1
     ORDER BY resolved_at DESC,ticket_id LIMIT $2
    )
    SELECT a.*,r.read_at FROM (SELECT * FROM request_items UNION ALL SELECT * FROM ticket_items) a
    LEFT JOIN activity_read_receipts r ON r.office_id=$1 AND r.actor_id=$3 AND r.kind=a.kind AND r.reference_id=a.reference_id AND r.version=a.version
    ORDER BY a.created_at DESC,a.kind,a.reference_id,a.version DESC LIMIT $2`,[actor.officeId,limit+1,actor.userId])).rows;
   return {activity:rows.slice(0,limit),truncated:rows.length>limit};
  });
 });
 app.post('/v1/activity/read',{preHandler:authenticate,schema:{body:{type:'object',additionalProperties:false,required:['kind','referenceId','version'],properties:{kind:{enum:['matter','support']},referenceId:{type:'string',pattern:UUID.source.replaceAll('a-f','a-fA-F')},version:{type:'integer',minimum:1,maximum:2147483647}}}}},req=>repo.transaction(req.identity,req.officeId,async(db,actor)=>{
  const {kind,referenceId,version}=req.body;
  await consumeActorBudget(db,actor,'activity',60);
  const visible=kind==='matter'
   ?await db.query('SELECT 1 FROM request_events WHERE office_id=$1 AND request_id=$2 AND request_version=$3',[actor.officeId,referenceId,version])
   :version===1?await db.query('SELECT 1 FROM support_resolutions WHERE office_id=$1 AND ticket_id=$2',[actor.officeId,referenceId]):{rowCount:0};
  requireCondition(visible.rowCount===1,404,'NOT_FOUND','Activity not found.');
  const result=await db.query('INSERT INTO activity_read_receipts(office_id,actor_id,kind,reference_id,version) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[actor.officeId,actor.userId,kind,referenceId,version]);
  return {read:true,replayed:result.rowCount===0};
 }));
}
