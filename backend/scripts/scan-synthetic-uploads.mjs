import pg from 'pg';
import {requireSecret} from '../src/config/secrets.mjs';
import {createClamdScanner} from '../src/module/operations/scanning/clamd.mjs';
import {scanOne,verifyScannerRole} from '../src/module/operations/scanning/scan.repository.mjs';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_SCAN!=='true')throw Error('Explicit fictional scan approval required.');
const scanner=createClamdScanner(Number(process.env.CLAMD_PORT||3310));
const pool=new pg.Pool({connectionString:requireSecret('SCANNER_DATABASE_URL'),max:1,connectionTimeoutMillis:2000});
try{
 await verifyScannerRole(pool);const counts={pending:0,clean:0,blocked:0,failed:0,expired:0};
 for(let i=0;i<10;i++){const s=await scanOne(pool,scanner);if(!s)break;counts[s]++;}
 console.log(JSON.stringify({event:'synthetic_scan',...counts}));
}finally{await pool.end()}
