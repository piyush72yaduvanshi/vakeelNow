import {randomUUID} from 'node:crypto';
import {requireSecret} from '../src/config/secrets.mjs';
import {probeNotificationProvider} from '../src/module/operations/notifications/provider-probes.mjs';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SANDBOX_NOTIFICATION_PROBE!=='true')throw Error('Explicit sandbox provider approval required.');
const channel=process.argv[2];let config;
if(channel==='email')config={key:requireSecret('RESEND_TEST_KEY'),probeId:'probe-'+randomUUID()};
else if(channel==='sms'){
 if(process.env.TWILIO_TEST_CREDENTIALS_CONFIRMED!=='true')throw Error('Dedicated Twilio test credentials must be confirmed.');
 config={sid:requireSecret('TWILIO_TEST_ACCOUNT_SID'),token:requireSecret('TWILIO_TEST_AUTH_TOKEN')};
}else if(channel==='push')config={project:process.env.FCM_SANDBOX_PROJECT,token:requireSecret('FCM_SANDBOX_ACCESS_TOKEN')};
else throw Error('Select exactly one channel: email, sms, push.');
console.log(JSON.stringify(await probeNotificationProvider(channel,config)));
