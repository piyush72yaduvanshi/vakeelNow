import {requireCondition,pageLimit} from '../requests/requests.domain.mjs';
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
    SELECT * FROM (SELECT * FROM request_items UNION ALL SELECT * FROM ticket_items) a
    ORDER BY created_at DESC,kind,reference_id,version DESC LIMIT $2`,[actor.officeId,limit+1])).rows;
   return {activity:rows.slice(0,limit),truncated:rows.length>limit};
  });
 });
}
