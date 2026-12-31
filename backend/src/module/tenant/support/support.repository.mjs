import {requireCondition,UUID,pageLimit,decodeCursor,encodeCursor} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
export const SUPPORT_CATEGORIES=['account','privacy','technical','accessibility','feedback'];
const fields=`t.id,t.category,t.body,t.created_at,
 CASE WHEN r.ticket_id IS NULL THEN 'open' ELSE 'resolved' END AS status,
 r.response,r.resolved_at`;
const join=' FROM support_tickets t LEFT JOIN support_resolutions r ON r.office_id=t.office_id AND r.ticket_id=t.id';
const validateText=(v,min)=>{const trimmed=typeof v==='string'?v.trim():'';requireCondition(trimmed.length>=min&&trimmed.length<=600,400,'INVALID_INPUT','Use fictional support text only.');return trimmed};
function validateId(id){requireCondition(typeof id==='string'&&UUID.test(id),400,'INVALID_ID','Invalid ticket reference.');return id.toLowerCase()}
export class SupportRepository {
 constructor(repo,{limit=60}={}){this.repo=repo;this.limit=limit}
 async withBudget(identity,officeId,action){
  return this.repo.transaction(identity,officeId,async(db,actor)=>{
   requireCondition(['client','advocate','operator'].includes(actor.role),403,'ROLE_DENIED','Access denied.');
   await consumeActorBudget(db,actor,'support',this.limit);
   return action(db,actor);
  });
 }
 async getRow(db,officeId,id){
  return (await db.query('SELECT '+fields+join+' WHERE t.office_id=$1 AND t.id=$2',[officeId,id])).rows[0];
 }
 async list(identity,officeId,query={}){
  const limit=pageLimit(query.limit),cursor=decodeCursor(query.cursor),status=query.status??'all';
  requireCondition(['all','open','resolved'].includes(status),400,'INVALID_STATUS','Invalid ticket status.');
  return this.withBudget(identity,officeId,async db=>{
   const args=[officeId];let where='t.office_id=$1';
   if(status!=='all')where+=status==='open'?' AND r.ticket_id IS NULL':' AND r.ticket_id IS NOT NULL';
   if(cursor){args.push(cursor.time,cursor.id);where+=' AND (t.created_at,t.id)<($2::timestamptz,$3::uuid)'}
   args.push(limit+1);
   const rows=(await db.query('SELECT '+fields+join+' WHERE '+where+' ORDER BY t.created_at DESC,t.id DESC LIMIT $'+args.length,args)).rows;
   const tickets=rows.slice(0,limit);
   return {tickets,nextCursor:rows.length>limit?encodeCursor(tickets.at(-1)):null};
  });
 }
 async audit(identity,officeId,matterId,query={}){
  const id=validateId(matterId),limit=pageLimit(query.limit);
  return this.withBudget(identity,officeId,async(db,actor)=>{
   requireCondition(actor.role==='operator',403,'ROLE_DENIED','Only office operators can review audit metadata.');
   requireCondition((await db.query('SELECT id FROM assistance_requests WHERE office_id=$1 AND id=$2',[officeId,id])).rowCount===1,404,'NOT_FOUND','Matter not found.');
   const rows=(await db.query('SELECT kind,request_version,created_at FROM request_events WHERE office_id=$1 AND request_id=$2 ORDER BY request_version DESC LIMIT $3',[officeId,id,limit+1])).rows;
   return {events:rows.slice(0,limit),truncated:rows.length>limit};
  });
 }
 async create(identity,officeId,input){
  const id=validateId(input?.id),body=validateText(input?.body,5);
  requireCondition(SUPPORT_CATEGORIES.includes(input.category)&&input.syntheticOnly===true,400,'INVALID_INPUT','Select a fictional support category.');
  return this.withBudget(identity,officeId,async(db,actor)=>{
   requireCondition(actor.role!=='operator',403,'ROLE_DENIED','Only requesters can create tickets.');
   const result=await db.query('INSERT INTO support_tickets(office_id,id,requester_id,category,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',[officeId,id,actor.userId,input.category,body]);
   const ticket=await this.getRow(db,officeId,id);
   requireCondition(ticket&&ticket.category===input.category&&ticket.body===body,409,'TICKET_CONFLICT','Ticket reference already used.');
   return {ticket,replayed:result.rowCount===0};
  });
 }
 async resolve(identity,officeId,id,input){
  id=validateId(id);const response=validateText(input?.response,3);
  requireCondition(input.syntheticOnly===true,400,'INVALID_INPUT','Use fictional support text only.');
  return this.withBudget(identity,officeId,async(db,actor)=>{
   requireCondition(actor.role==='operator',403,'ROLE_DENIED','Only office operators can resolve tickets.');
   requireCondition(await this.getRow(db,officeId,id),404,'NOT_FOUND','Ticket not found.');
   const result=await db.query('INSERT INTO support_resolutions(office_id,ticket_id,resolver_id,response) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING ticket_id',[officeId,id,actor.userId,response]);
   const ticket=await this.getRow(db,officeId,id);
   // Exact retry is accepted only from the resolver who recorded the response.
   const resolved=(await db.query('SELECT resolver_id FROM support_resolutions WHERE office_id=$1 AND ticket_id=$2',[officeId,id])).rows[0];
   requireCondition(resolved?.resolver_id===actor.userId&&ticket?.response===response,409,'ALREADY_RESOLVED','Ticket already resolved.');
   return {ticket,replayed:result.rowCount===0};
  });
 }
}
