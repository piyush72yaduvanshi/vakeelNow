import pg from 'pg';
import { env,required,max,maxWaiting,vectorRetrieval,issuer,audience,jwksUri } from './config/environment.mjs';
import { createOidcAuthenticator } from './middleware/oidc-auth.mjs';
import { createStagingApp } from './app.mjs';
const pool=new pg.Pool({connectionString:required('DATABASE_URL'),max,connectionTimeoutMillis:2000,idleTimeoutMillis:30000});
const app=createStagingApp({pool,authenticate:createOidcAuthenticator({issuer,audience,jwksUri}),logLevel:env.LOG_LEVEL||'info',maxWaiting,vectorRetrieval});
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>app.close().catch(()=>process.exitCode=1));
await app.listen({host:env.HOST||'127.0.0.1',port:Number(env.PORT||3001)});
