import pg from 'pg';
import {requireSecret} from '../src/config/secrets.mjs';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_RETENTION!=='true')throw Error('Explicit synthetic retention approval required.');
const pool=new pg.Pool({connectionString:requireSecret('RETENTION_DATABASE_URL'),max:1,connectionTimeoutMillis:2000,statement_timeout:10000});
try{
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls AND pg_has_role(current_user,'vn_upload_retention','USAGE')
 AND NOT has_any_column_privilege(current_user,'public.matter_uploads','SELECT,INSERT,UPDATE')
 AND NOT has_table_privilege(current_user,'public.matter_uploads','DELETE,TRUNCATE')
 AND NOT has_table_privilege(current_user,'public.assistance_requests','SELECT') AS safe
 FROM pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Dedicated restricted retention login required.');
 // One bounded batch per invocation, scheduled by the staging operator.
 const result=await pool.query('SELECT public.expire_matter_uploads(100) AS expired');
 console.log(JSON.stringify({event:'synthetic_upload_expiry',count:result.rows[0].expired}));
}finally{await pool.end()}
