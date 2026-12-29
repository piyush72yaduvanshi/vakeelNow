export async function verifyBrokerRole(pool){
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls AND
 pg_has_role(current_user,'vn_broker_publisher','USAGE') AND
 NOT pg_has_role(current_user,'vn_outbox_consumer','USAGE') AND
 NOT has_column_privilege(current_user,'public.internal_event_receipts','office_id','SELECT') AND
 NOT has_table_privilege(current_user,'public.assistance_requests','SELECT') AND
 NOT has_table_privilege(current_user,'public.approved_documents','SELECT') AS safe
 FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Restricted broker identity required.');
}
// At-least-once: if broker confirms but DB commit fails, event_id must be deduplicated by downstream.
export async function dispatchOne(pool,publisher){
 let db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query("SET LOCAL statement_timeout = '5s'");
  await db.query("SET LOCAL lock_timeout = '2s'");
  await db.query("SET LOCAL idle_in_transaction_session_timeout = '8s'");
  const {rows}=await db.query(`SELECT event_id,request_version,event_type FROM public.internal_event_receipts
   WHERE broker_confirmed_at IS NULL ORDER BY delivered_at,event_id LIMIT 1 FOR UPDATE SKIP LOCKED`);
  if(!rows.length){await db.query('COMMIT');return false}
  const row=rows[0];
  await publisher.publish({eventId:row.event_id,version:row.request_version,type:row.event_type});
  const result=await db.query('UPDATE public.internal_event_receipts SET broker_confirmed_at=clock_timestamp() WHERE event_id=$1 AND broker_confirmed_at IS NULL',[row.event_id]);
  if(result.rowCount!==1)throw Error('Unexpected broker delivery state.');
  await db.query('COMMIT');return true;
 }catch(e){try{await db.query('ROLLBACK')}catch{db.release(true);db=null}throw e}
 finally{db?.release()}
}
