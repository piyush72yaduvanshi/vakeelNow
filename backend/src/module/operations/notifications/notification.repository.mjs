export async function verifyNotificationRole(pool){
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls
 AND pg_has_role(current_user,'vn_notification_dispatcher','USAGE')
 AND NOT has_any_column_privilege(current_user,'public.internal_event_receipts','SELECT,INSERT,UPDATE')
 AND NOT has_any_column_privilege(current_user,'public.assistance_requests','SELECT,INSERT,UPDATE')
 AND NOT has_any_column_privilege(current_user,'public.matter_uploads','SELECT,INSERT,UPDATE')
 AND NOT has_table_privilege(current_user,'public.synthetic_notification_jobs','INSERT,DELETE,TRUNCATE')
 AS safe FROM pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Dedicated restricted notification identity required.');
}
// At-least-once delivery. Sink must deduplicate event_id + channel across retries.
export async function dispatchNotification(pool,transport){
 let db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query("SET LOCAL statement_timeout='5s'");
  await db.query("SET LOCAL idle_in_transaction_session_timeout='8s'");
  const job=(await db.query(`SELECT event_id,channel,event_type,event_version,attempts FROM synthetic_notification_jobs
   WHERE state IN ('queued','retry') AND next_attempt_at<=clock_timestamp() AND attempts<5
   ORDER BY next_attempt_at,event_id,channel LIMIT 1 FOR UPDATE SKIP LOCKED`)).rows[0];
  if(!job){await db.query('COMMIT');return null}
  let delivered=false;
  try{await transport.send({eventId:job.event_id,channel:job.channel,eventType:job.event_type,version:job.event_version});delivered=true}catch{/* No provider payload or secrets in logs. */}
  const attempts=job.attempts+1,state=delivered?'delivered':attempts>=5?'dead':'retry';
  const updated=await db.query(`UPDATE synthetic_notification_jobs SET state=$1,attempts=$2,
   delivered_at=CASE WHEN $1='delivered' THEN clock_timestamp() ELSE NULL END,
   next_attempt_at=clock_timestamp()+($3::int * interval '1 second')
   WHERE event_id=$4 AND channel=$5`,[state,attempts,Math.min(300,2**attempts),job.event_id,job.channel]);
  if(updated.rowCount!==1)throw Error('Unexpected notification state.');
  await db.query('COMMIT');return state;
 }catch(e){try{await db.query('ROLLBACK')}catch{db.release(true);db=null}throw e}
 finally{db?.release()}
}
