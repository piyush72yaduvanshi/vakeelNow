// Internal durable delivery, not a broker/webhook publisher. Each batch is atomic.
export async function verifyWorkerRole(pool){
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls AND
 pg_has_role(current_user,'vn_outbox_consumer','USAGE') AND
 NOT has_table_privilege(current_user,'public.assistance_requests','SELECT') AND
 NOT has_table_privilege(current_user,'public.approved_documents','SELECT') AND
 NOT has_table_privilege(current_user,'public.outbox','INSERT') AS safe
 FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Dedicated restricted outbox identity required.');
}
export async function deliverBatch(pool,limit=50){
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid event batch size.');
 let db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query("SET LOCAL statement_timeout = '5s'");
  await db.query("SET LOCAL lock_timeout = '2s'");
  const {rows}=await db.query(`SELECT id,office_id,request_id,request_version,event_type
   FROM public.outbox WHERE published_at IS NULL ORDER BY created_at,id LIMIT $1 FOR UPDATE SKIP LOCKED`,[limit]);
  for(const row of rows){
   const args=[row.id,row.office_id,row.request_id,row.request_version,row.event_type];
   // A receipt and its delivery marker commit together. Unexpected preexisting receipts fail closed.
   await db.query(`INSERT INTO public.internal_event_receipts(event_id,office_id,request_id,request_version,event_type)
    VALUES($1,$2,$3,$4,$5)`,args);
   const updated=await db.query(`UPDATE public.outbox SET published_at=clock_timestamp(),attempts=attempts+1
     WHERE id=$1 AND published_at IS NULL`,[row.id]);
   if(updated.rowCount!==1)throw Error('Delivery state changed unexpectedly.');
  }
  await db.query('COMMIT');
  return rows.length;
 }catch(e){try{await db.query('ROLLBACK')}catch{db.release(true);db=null}throw e}
 finally{db?.release()}
}
