import { randomUUID } from 'node:crypto';
import { ApiError, requireCondition, normalizeRequest, normalizeIdempotencyKey, digestRequest, canRead, nextState, encodeCursor, decodeCursor, pageLimit } from './requests.domain.mjs';
const publicFields = 'id,office_id,client_id,advocate_id,service,court,hearing_date,summary,scope,status,version,created_at,updated_at';
const operatorFields = 'id,office_id,service,status,version,created_at,updated_at';
export class RequestRepository {
  constructor(pool,{maxWaiting=64}={}){this.pool=pool;this.maxWaiting=maxWaiting}
  // Re-evaluate membership for each transaction. A trusted OIDC subject is the
  // identity; the role and verification state are resolved from PostgreSQL.
  async transaction(identity, officeId, work){
    requireCondition((this.pool.waitingCount||0)<this.maxWaiting,503,'SERVER_BUSY','Service temporarily busy. Retry later.');
    let db;
    try{db=await this.pool.connect()}catch{throw new ApiError(503,'SERVER_BUSY','Database temporarily unavailable. Retry later.')}
    try {
      await db.query('BEGIN');
      await db.query("SET LOCAL statement_timeout = '5s'");
      await db.query("SET LOCAL lock_timeout = '2s'");
      await db.query("SET LOCAL idle_in_transaction_session_timeout = '10s'");
      const access=await db.query(`SELECT user_id,role,advocate_verified FROM public.resolve_request_actor($1,$2,$3)`, [identity.issuer,identity.subject,officeId]);
      requireCondition(access.rowCount===1,403,'OFFICE_ACCESS_DENIED','Office access denied.');
      const a=access.rows[0];
      const actor={userId:a.user_id,role:a.role,officeId,verified:a.advocate_verified};
      await db.query("SELECT set_config('vakeelnow.office_id',$1,true),set_config('vakeelnow.actor_id',$2,true),set_config('vakeelnow.document_access',$3,true),set_config('vakeelnow.actor_role',$4,true)",[officeId,actor.userId,actor.role==='client'||(actor.role==='advocate'&&actor.verified)?'allowed':'denied',actor.role]);
      const result=await work(db,actor);
      await db.query('COMMIT');return result;
    }catch(e){
      try{await db.query('ROLLBACK')}catch{db.release(true);db=null}
      if(e.code==='55P03'||e.code==='57014'||e.code==='40001'||e.code==='40P01')throw new ApiError(503,'RETRY_LATER','Temporary contention; retry with the same idempotency key.');
      throw e;
    }finally{db?.release()}
  }
  async recordEvent(db,actor,row,kind){
    await db.query('INSERT INTO request_events(office_id,request_id,actor_id,kind,request_version) VALUES($1,$2,$3,$4,$5)',[actor.officeId,row.id,actor.userId,kind,row.version]);
    await db.query('INSERT INTO outbox(id,office_id,request_id,request_version,event_type) VALUES($1,$2,$3,$4,$5)',[randomUUID(),actor.officeId,row.id,row.version,kind]);
  }
  async create(identity,officeId,input,key){
    const data=normalizeRequest(input),idempotencyKey=normalizeIdempotencyKey(key),digest=digestRequest(data);
    return this.transaction(identity,officeId,async(db,actor)=>{
      requireCondition(actor.role==='client',403,'ROLE_DENIED','Only a connected client may create a request.');
      await db.query('INSERT INTO request_idempotency(office_id,actor_id,idempotency_key,payload_digest) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[officeId,actor.userId,idempotencyKey,digest]);
      const entry=(await db.query('SELECT payload_digest,request_id FROM request_idempotency WHERE office_id=$1 AND actor_id=$2 AND idempotency_key=$3 FOR UPDATE',[officeId,actor.userId,idempotencyKey])).rows[0];
      requireCondition(entry.payload_digest===digest,409,'IDEMPOTENCY_CONFLICT','This key was used for different request data.');
      if(entry.request_id){
        const row=(await db.query('SELECT '+publicFields+' FROM assistance_requests WHERE office_id=$1 AND id=$2',[officeId,entry.request_id])).rows[0];
        requireCondition(row&&canRead(actor,row),404,'NOT_FOUND','Request not found.');
        return {replayed:true,request:row};
      }
      const id=randomUUID();
      const row=(await db.query(`INSERT INTO assistance_requests(id,office_id,client_id,service,court,hearing_date,summary,consented_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp()) RETURNING ${publicFields}`,[id,officeId,actor.userId,data.service,data.court,data.hearingDate,data.summary])).rows[0];
      await db.query('UPDATE request_idempotency SET request_id=$1 WHERE office_id=$2 AND actor_id=$3 AND idempotency_key=$4',[id,officeId,actor.userId,idempotencyKey]);
      await this.recordEvent(db,actor,row,'submitted');
      return {replayed:false,request:row};
    });
  }
  async list(identity,officeId,query={}){
    const limit=pageLimit(query.limit),cursor=decodeCursor(query.cursor);
    return this.transaction(identity,officeId,async(db,actor)=>{
      const params=[officeId];
      let scope='office_id=$1';
      if(actor.role==='client'){params.push(actor.userId);scope+=' AND client_id=$2'}
      else if(actor.role==='advocate'){requireCondition(actor.verified,403,'VERIFICATION_PENDING','Advocate review pending.');params.push(actor.userId);scope+=' AND (advocate_id IS NULL OR advocate_id=$2)'}
      else requireCondition(actor.role==='operator',403,'ROLE_DENIED','Access denied.');
      if(cursor){const idx=params.length+1;params.push(cursor.time,cursor.id);scope+=' AND (created_at,id) < ($'+idx+'::timestamptz,$'+(idx+1)+'::uuid)'}
      params.push(limit+1);
      const fields=actor.role==='operator'?operatorFields:publicFields;
      const rows=(await db.query('SELECT '+fields+' FROM assistance_requests WHERE '+scope+' ORDER BY created_at DESC,id DESC LIMIT $'+params.length,params)).rows;
      const more=rows.length>limit,items=rows.slice(0,limit);
      return {requests:items,nextCursor:more?encodeCursor(items.at(-1)):null};
    });
  }
  async read(identity,officeId,id){
    return this.transaction(identity,officeId,async(db,actor)=>{
      // Never select or return private matter details for an operator.
      requireCondition(actor.role!=='operator',404,'NOT_FOUND','Request not found.');
      const row=(await db.query('SELECT '+publicFields+' FROM assistance_requests WHERE office_id=$1 AND id=$2',[officeId,id])).rows[0];
      requireCondition(row&&canRead(actor,row),404,'NOT_FOUND','Request not found.');return row;
    });
  }
  async transition(identity,officeId,id,input){
    return this.transaction(identity,officeId,async(db,actor)=>{
      requireCondition(actor.role!=='operator',404,'NOT_FOUND','Request not found.');
      const row=(await db.query('SELECT '+publicFields+' FROM assistance_requests WHERE office_id=$1 AND id=$2 FOR UPDATE',[officeId,id])).rows[0];
      requireCondition(row&&canRead(actor,row),404,'NOT_FOUND','Request not found.');
      const next=nextState(actor,row,input);
      const updated=(await db.query(`UPDATE assistance_requests SET status=$1,advocate_id=$2,scope=$3,version=$4,updated_at=date_trunc('milliseconds',clock_timestamp())
        WHERE office_id=$5 AND id=$6 AND version=$7 RETURNING ${publicFields}`,[next.status,next.advocateId,next.scope,next.version,officeId,id,row.version])).rows[0];
      requireCondition(updated,409,'STALE_VERSION','Refresh the request before changing it.');
      await this.recordEvent(db,actor,updated,updated.status);
      return updated;
    });
  }
}
