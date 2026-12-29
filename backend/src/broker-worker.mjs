import pg from 'pg';
import {setTimeout as sleep} from 'node:timers/promises';
import {requireSecret} from './config/secrets.mjs';
import {verifyBrokerRole,dispatchOne} from './module/operations/outbox/broker.repository.mjs';
import {createRabbitPublisher} from './module/operations/outbox/rabbit-publisher.mjs';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_BROKER!=='true')throw Error('Explicit synthetic broker approval required.');
const pool=new pg.Pool({connectionString:requireSecret('BROKER_DATABASE_URL'),max:1,connectionTimeoutMillis:2000});
const stop=new AbortController();
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>stop.abort());
pool.on('error',()=>{process.exitCode=1;stop.abort()});
let publisher;
try{
 await verifyBrokerRole(pool);
 publisher=await createRabbitPublisher({url:requireSecret('BROKER_AMQP_URL')});
 while(!stop.signal.aborted){
  if(!await dispatchOne(pool,publisher))await sleep(1000,undefined,{signal:stop.signal}).catch(e=>{if(e.name!=='AbortError')throw e});
 }
}catch{console.error(JSON.stringify({event:'synthetic_broker_worker_failed'}));process.exitCode=1}
finally{await publisher?.close();await pool.end()}
