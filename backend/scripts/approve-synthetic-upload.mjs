import pg from 'pg';
import {requireSecret} from '../src/config/secrets.mjs';
import {UUID} from '../src/module/tenant/requests/requests.domain.mjs';
const ids=[process.env.REVIEW_OFFICE_ID,process.env.REVIEW_MATTER_ID,process.env.REVIEW_UPLOAD_ID];
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_FILE_RELEASE!=='true'||!ids.every(v=>typeof v==='string'&&UUID.test(v)))throw Error('Explicit single fictional sample release approval required.');
const pool=new pg.Pool({connectionString:requireSecret('REVIEW_DATABASE_URL'),max:1,connectionTimeoutMillis:2000,statement_timeout:5000});
try{
 const {rows}=await pool.query(`SELECT NOT r.rolsuper AND NOT r.rolbypassrls AND pg_has_role(current_user,'vn_upload_reviewer','USAGE')
 AND NOT has_any_column_privilege(current_user,'public.matter_uploads','SELECT,INSERT,UPDATE')
 AND NOT has_function_privilege(current_user,'public.claim_synthetic_upload_scan()','EXECUTE')
 AS safe FROM pg_roles r WHERE r.rolname=current_user`);
 if(rows[0]?.safe!==true)throw Error('Dedicated restricted reviewer identity required.');
 const result=await pool.query('SELECT public.approve_synthetic_upload($1,$2,$3) AS approved',ids);
 console.log(JSON.stringify({event:'synthetic_upload_review',approved:result.rows[0].approved}));
 if(!result.rows[0].approved)process.exitCode=2;
}finally{await pool.end()}
