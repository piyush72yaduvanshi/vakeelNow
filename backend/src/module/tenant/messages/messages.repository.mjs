import {requireCondition,UUID,pageLimit,decodeCursor,encodeCursor} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
const fields='id,matter_id,sender_id,body,created_at';
export class MessageRepository {
 constructor(repo,{limit=60}={}){this.repo=repo;this.limit=limit}
 async access(db,actor,matterId){
  requireCondition(UUID.test(matterId),400,'INVALID_ID','Invalid matter reference.');
  requireCondition(actor.role==='client'||(actor.role==='advocate'&&actor.verified),404,'NOT_FOUND','Matter not found.');
  const result=await db.query(`SELECT status FROM assistance_requests
   WHERE office_id=$1 AND id=$2 AND advocate_id IS NOT NULL
   AND (($3='client' AND client_id=$4) OR ($3='advocate' AND advocate_id=$4)) FOR SHARE`,
   [actor.officeId,matterId,actor.role,actor.userId]);
  requireCondition(result.rowCount===1,404,'NOT_FOUND','Matter not found.');
  await consumeActorBudget(db,actor,'messages',this.limit);
  return result.rows[0];
 }
 async list(identity,officeId,matterId,query={}){
  const limit=pageLimit(query.limit),cursor=decodeCursor(query.cursor);
  return this.repo.transaction(identity,officeId,async(db,actor)=>{
   await this.access(db,actor,matterId);
   const args=[officeId,matterId];
   let where='office_id=$1 AND matter_id=$2';
   if(cursor){args.push(cursor.time,cursor.id);where+=' AND (created_at,id)<($3::timestamptz,$4::uuid)'}
   args.push(limit+1);
   const rows=(await db.query('SELECT '+fields+' FROM matter_messages WHERE '+where+' ORDER BY created_at DESC,id DESC LIMIT $'+args.length,args)).rows;
   const items=rows.slice(0,limit);
   return {messages:items,nextCursor:rows.length>limit?encodeCursor(items.at(-1)):null};
  });
 }
 async create(identity,officeId,matterId,input){
  const id=typeof input?.id==='string'?input.id.toLowerCase():null,body=typeof input?.body==='string'?input.body.trim():'';
  requireCondition(typeof id==='string'&&UUID.test(id)&&body.length>0&&body.length<=1000&&input.syntheticOnly===true,400,'INVALID_INPUT','Use a valid fictional message and reference.');
  return this.repo.transaction(identity,officeId,async(db,actor)=>{
   const matter=await this.access(db,actor,matterId);
   // Serialize retries for the same office, matter and message. A collision merely delays unrelated writes.
   await db.query("SELECT pg_advisory_xact_lock(17285006,hashtext($1::uuid::text||$2::uuid::text||$3::uuid::text))",[officeId,matterId,id]);
   const args=[officeId,matterId,id];
   const old=(await db.query('SELECT '+fields+' FROM matter_messages WHERE office_id=$1 AND matter_id=$2 AND id=$3',args)).rows[0];
   if(old){
    requireCondition(old.sender_id===actor.userId&&old.body===body,409,'MESSAGE_CONFLICT','Message reference already used.');
    return {message:old,replayed:true};
   }
   requireCondition(['proposed','confirmed'].includes(matter.status),409,'MATTER_CLOSED','Messaging is not open for this matter.');
   const row=(await db.query('INSERT INTO matter_messages(office_id,matter_id,id,sender_id,body) VALUES($1,$2,$3,$4,$5) RETURNING '+fields,[...args,actor.userId,body])).rows[0];
   return {message:row,replayed:false};
  });
 }
}
