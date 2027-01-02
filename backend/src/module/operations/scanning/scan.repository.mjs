export async function verifyScannerRole(pool){
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls
 AND pg_has_role(current_user,'vn_upload_scanner','USAGE')
 AND NOT has_any_column_privilege(current_user,'public.assistance_requests','SELECT,INSERT,UPDATE')
 AND NOT has_any_column_privilege(current_user,'public.matter_uploads','SELECT,INSERT,UPDATE')
 AND NOT has_column_privilege(current_user,'public.matter_uploads','approved_at','UPDATE')
 AND NOT has_table_privilege(current_user,'public.matter_uploads','INSERT,DELETE,TRUNCATE')
 AND NOT has_function_privilege(current_user,'public.approve_synthetic_upload(uuid,uuid,uuid)','EXECUTE')
 AS safe FROM pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Dedicated restricted scanner identity required.');
}
export async function scanOne(pool,scanner){
 let db=await pool.connect();
 try{
  await db.query('BEGIN');await db.query("SET LOCAL statement_timeout='5s'");await db.query("SET LOCAL idle_in_transaction_session_timeout='8s'");
  const row=(await db.query('SELECT * FROM public.claim_synthetic_upload_scan()')).rows[0];
  if(!row){await db.query('COMMIT');return null}
  const attempts=row.scan_attempts+1;let state=attempts>=3?'failed':'pending';
  try{const result=await scanner.scan(row.payload);if(['clean','blocked'].includes(result))state=result}catch{}
  const result=await db.query('SELECT public.finish_synthetic_upload_scan($1,$2,$3,$4,$5) AS updated',[row.office_id,row.matter_id,row.id,attempts,state]);
  await db.query('COMMIT');return result.rows[0].updated?state:'expired';
 }catch(e){try{await db.query('ROLLBACK')}catch{db.release(true);db=null}throw e}
 finally{db?.release()}
}
