import pg from 'pg';
import {requireSecret} from '../src/config/secrets.mjs';
import {UUID} from '../src/module/tenant/requests/requests.domain.mjs';
const id=process.env.ERASURE_ACCOUNT_ID||'';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_ACCOUNT_ERASURE!=='true'||!UUID.test(id))throw Error('Explicit single fictional account erasure approval required.');
const pool=new pg.Pool({connectionString:requireSecret('ERASURE_DATABASE_URL'),max:1,connectionTimeoutMillis:2000,statement_timeout:10000});
try{
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls AND pg_has_role(current_user,'vn_account_eraser','USAGE')
 AND NOT has_any_column_privilege(current_user,'public.app_users','SELECT,INSERT,UPDATE')
 AND NOT has_table_privilege(current_user,'public.app_users','DELETE,TRUNCATE')
 AND NOT has_any_column_privilege(current_user,'public.memberships','SELECT,INSERT,UPDATE')
 AND NOT has_table_privilege(current_user,'public.memberships','DELETE,TRUNCATE') AS safe FROM pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Dedicated restricted erasure identity required.');
 const result=await pool.query('SELECT public.erase_inactive_synthetic_account($1) AS status',[id]);
 console.log(JSON.stringify({event:'synthetic_account_erasure',status:result.rows[0].status}));
 if(!['erased','not_found'].includes(result.rows[0].status))process.exitCode=2;
}finally{await pool.end()}
