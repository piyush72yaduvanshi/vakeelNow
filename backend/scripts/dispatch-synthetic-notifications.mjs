import pg from 'pg';
import {requireSecret} from '../src/config/secrets.mjs';
import {dispatchNotification,verifyNotificationRole} from '../src/module/operations/notifications/notification.repository.mjs';
import {createSyntheticNotificationTransport} from '../src/module/operations/notifications/synthetic-transport.mjs';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_NOTIFICATION_DELIVERY!=='true')throw Error('Explicit synthetic delivery approval required.');
const transport=createSyntheticNotificationTransport(process.env.SYNTHETIC_NOTIFICATION_SINK_URL||'');
const pool=new pg.Pool({connectionString:requireSecret('NOTIFICATION_DATABASE_URL'),max:1,connectionTimeoutMillis:2000});
try{
 await verifyNotificationRole(pool);
 const counts={delivered:0,retry:0,dead:0};
 for(let i=0;i<30;i++){const state=await dispatchNotification(pool,transport);if(state===null)break;counts[state]++;}
 console.log(JSON.stringify({event:'synthetic_notification_dispatch',...counts}));
}finally{await pool.end()}
