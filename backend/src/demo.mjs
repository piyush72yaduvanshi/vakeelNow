import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDB } from './config/demo-db.mjs';
import { now,hash,fail,HttpError } from './utils/demo-http.mjs';
import { securityHeaders,enforceOrigin } from './middleware/demo-security.mjs';
import { authRoutes } from './module/demo/auth/auth.routes.mjs';
import { requestsRoutes } from './module/demo/requests/requests.routes.mjs';
import { supportRoutes } from './module/demo/support/support.routes.mjs';
import { workspaceRoutes } from './module/demo/workspace/workspace.routes.mjs';
import { adminRoutes } from './module/demo/admin/admin.routes.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const publicUser=u=>({id:u.id,email:u.email,name:u.name,role:u.role,office_id:u.office_id,verified:!!u.verified,office_name:u.office_name||null});
export function createApp({dbPath=process.env.DB_PATH||join(root,'data','vakeelnow.sqlite')}={}){
 const db=openDB(dbPath), rate=new Map();
 const one=(s,...p)=>db.prepare(s).get(...p);const all=(s,...p)=>db.prepare(s).all(...p);const run=(s,...p)=>db.prepare(s).run(...p);
 const userByID=id=>one('SELECT u.*,o.name AS office_name FROM users u LEFT JOIN offices o ON o.id=u.office_id WHERE u.id=?',id);
 const getToken=req=>{const a=req.headers.authorization;if(a?.startsWith('Bearer '))return a.slice(7);return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('vn_session='))?.slice(11)||''};
 const auth=req=>{const token=getToken(req);if(!token)fail(401,'Sign in first.');const s=one('SELECT user_id FROM sessions WHERE token_hash=? AND expires>?',hash(token),Date.now());if(!s)fail(401,'Session expired.');return userByID(s.user_id)};
 const role=(u,...roles)=>{if(!roles.includes(u.role))fail(403,'This action is not available for your role.')};
 const advocate=u=>{role(u,'advocate');if(!u.verified)fail(403,'Advocate enrolment review pending.')};
 const audit=(u,a,id)=>run('INSERT INTO audit(actor_id,action,target_id,created_at) VALUES(?,?,?,?)',u.id,a,id,now());
 const event=(u,id,kind,detail)=>{run('INSERT INTO events(request_id,actor_id,kind,detail,created_at) VALUES(?,?,?,?,?)',id,u.id,kind,detail,now());audit(u,kind,id)};
 const visible=(u,id)=>{const r=one('SELECT * FROM requests WHERE id=?',id);if(!r)fail(404,'Request not found.');if(u.role==='client'&&r.client_id===u.id)return r;if(u.role==='advocate'&&u.verified&&r.office_id===u.office_id&&(!r.advocate_id||r.advocate_id===u.id))return r;fail(404,'Request not found.')};
 const detail=(u,id)=>{const r=visible(u,id);return {...r,client_name:userByID(r.client_id).name,advocate_name:r.advocate_id?userByID(r.advocate_id).name:null,events:all('SELECT e.*,u.name actor_name FROM events e JOIN users u ON u.id=e.actor_id WHERE request_id=? ORDER BY e.id',id),messages:all('SELECT m.*,u.name actor_name FROM messages m JOIN users u ON u.id=m.actor_id WHERE request_id=? ORDER BY m.id',id),documents:all('SELECT id,name,size,created_at FROM documents WHERE request_id=? ORDER BY created_at',id)}};
 const json=(res,status,value,headers={})=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(value))};
 function throttle(key,limit,ms){let r=rate.get(key);if(!r||r.until<Date.now())r={count:0,until:Date.now()+ms};r.count++;rate.set(key,r);if(rate.size>5000){for(const[k,v]of rate)if(v.until<Date.now())rate.delete(k)}if(r.count>limit)fail(429,'Too many attempts. Try again later.')}
 const server=createServer(async(req,res)=>{
 securityHeaders(res);
 try{
 const url=new URL(req.url,'http://localhost'),p=url.pathname,m=req.method;
 if(!p.startsWith('/api/')){
 const assets={'/':['index.html','text/html'],'/index.html':['index.html','text/html'],'/styles.css':['styles.css','text/css'],'/app.js':['app.js','text/javascript'],'/manifest.webmanifest':['manifest.webmanifest','application/manifest+json'],'/sw.js':['sw.js','text/javascript'],'/icon.png':['icon.png','image/png']};
 const asset=assets[p];if(m!=='GET'||!asset)fail(404,'Not found.');res.writeHead(200,{'Content-Type':asset[1],'Cache-Control':'no-cache'});return res.end(readFileSync(join(root,'frontend','dist','local',asset[0])));
 }
 // Cookie-authenticated browser requests are same-origin only; native clients use bearer auth.
 enforceOrigin(req,m);
 if(m==='GET'&&p==='/api/health')return json(res,200,{status:'ok',mode:'private-demo',database:'sqlite',live_services:false});
 const ctx={req,res,p,m,db,one,all,run,throttle,publicUser,userByID,getToken,json,role,advocate,audit,event,visible,detail};
 if(m==='POST'&&p==='/api/auth/login'){await authRoutes(ctx);return}
 ctx.u=auth(req);throttle('user:'+ctx.u.id,400,60000);
 for(const route of [authRoutes,requestsRoutes,supportRoutes,adminRoutes,workspaceRoutes])if(await route(ctx))return;
 fail(404,'Endpoint not found.');
 }catch(e){if(!(e instanceof HttpError))console.error(e);if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Unexpected server error.'});else res.end()}
 });
 server.on('close',()=>db.close());return {server,db};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';if(host!=='127.0.0.1'&&host!=='localhost')console.warn('DEMO ONLY: network access exposes seeded credentials. Use a trusted local development network, never public hosting.');
 const {server}=createApp();server.listen(port,host,()=>console.log(`VakeelNow demo: http://${host}:${port}`));for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
