import pg from 'pg';
import {createSemanticProvider} from '../src/module/tenant/assistant/semantic-provider.mjs';
import {UUID} from '../src/module/tenant/requests/requests.domain.mjs';
const {APPROVE_EXTERNAL_SYNTHETIC_PROCESSING,SYNTHETIC_ONLY,CURATOR_DATABASE_URL,OPENAI_API_KEY}=process.env;
const [officeId,documentId]=process.argv.slice(2);
if(APPROVE_EXTERNAL_SYNTHETIC_PROCESSING!=='true'||SYNTHETIC_ONLY!=='true'||!CURATOR_DATABASE_URL||!OPENAI_API_KEY||!UUID.test(officeId||'')||!UUID.test(documentId||''))throw Error('Explicit approved synthetic curation, credentials and office/document IDs required.');
const pool=new pg.Pool({connectionString:CURATOR_DATABASE_URL,max:1,connectionTimeoutMillis:3000});
try{
 const {rows}=await pool.query('SELECT title,passage,version FROM approved_documents WHERE office_id=$1 AND id=$2 AND approved AND synthetic_only',[officeId,documentId]);
 if(rows.length!==1)throw Error('Approved synthetic document unavailable.');
 const d=rows[0],provider=createSemanticProvider({apiKey:OPENAI_API_KEY});
 const v=await provider.embed(d.title+' '+d.passage);
 const r=await pool.query('UPDATE approved_documents SET semantic_embedding=$1::vector,semantic_revision=version WHERE office_id=$2 AND id=$3 AND version=$4 AND approved AND synthetic_only',[JSON.stringify(v),officeId,documentId,d.version]);
 if(r.rowCount!==1)throw Error('Document changed before embedding was committed.');
 console.log('Synthetic document embedding committed.');
}catch{console.error('Synthetic embedding failed or document changed.');process.exitCode=1}
finally{await pool.end()}
