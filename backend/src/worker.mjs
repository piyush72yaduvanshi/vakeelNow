import pg from 'pg';
import {writeFileSync} from 'node:fs';
import {requireSecret} from './config/secrets.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import {deliverBatch,verifyWorkerRole} from './module/operations/outbox/outbox.repository.mjs';
if(process.env.SYNTHETIC_ONLY!=='true')throw Error('Synthetic mode and a dedicated worker database URL required.');
const pool=new pg.Pool({connectionString:requireSecret('OUTBOX_DATABASE_URL'),max:2,connectionTimeoutMillis:2000,idleTimeoutMillis:30000});
const controller=new AbortController();
pool.on('error',()=>{console.error(JSON.stringify({event:'outbox_pool_failed'}));process.exitCode=1;controller.abort()});
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>controller.abort());
const pause=ms=>sleep(ms,undefined,{signal:controller.signal}).catch(e=>{if(e.name!=='AbortError')throw e});
try{
 await verifyWorkerRole(pool);
 let failures=0;
 while(!controller.signal.aborted){
  try{
   const delivered=await deliverBatch(pool);
   failures=0;
   if(process.env.WORKER_HEARTBEAT==='true')writeFileSync('/tmp/vn-worker-heartbeat',String(Date.now()),{mode:0o600});
   if(delivered)console.log(JSON.stringify({event:'outbox_batch_committed',count:delivered}));
   if(delivered<50)await pause(1000);
  }catch{
   failures++;
   console.error(JSON.stringify({event:'outbox_batch_failed',consecutiveFailures:failures}));
   // Exit after bounded failures so the supervisor can alert and restart.
   if(failures>=8){process.exitCode=1;break}
   await pause(Math.min(30000,1000*2**(failures-1)));
  }
 }
}finally{await pool.end()}
