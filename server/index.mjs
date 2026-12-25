import { createServer } from 'node:http';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDB,checkPassword } from './db.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const now=()=>new Date().toISOString(), hash=x=>createHash('sha256').update(x).digest('hex');
const services=['Court-day assistance','Consultation','Document review'];
const categories=['Request issue','Privacy concern','Account issue','Other'];
class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
const fail=(n,m)=>{throw new HttpError(n,m)};
function str(v,name,max=400,min=1){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,`${name} must be ${min}–${max} characters.`);return v.trim()}
function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail(400,'Use a valid hearing date.');return v}
function body(req,limit=120000){return new Promise((ok,no)=>{let n=0;let chunks=[];req.on('data',c=>{n+=c.length;if(n<=limit)chunks.push(c)});req.on('end',()=>{if(n>limit)return no(new HttpError(413,'Payload too large.'));try{const v=JSON.parse(Buffer.concat(chunks).toString()||'{}');if(!v||typeof v!=='object'||Array.isArray(v))throw Error();ok(v)}catch{no(new HttpError(400,'Invalid JSON body.'))}});req.on('error',no)})}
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
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 try{
 const url=new URL(req.url,'http://localhost'),p=url.pathname,m=req.method;
 if(!p.startsWith('/api/')){
 const assets={'/':['index.html','text/html'],'/index.html':['index.html','text/html'],'/styles.css':['styles.css','text/css'],'/app.js':['app.js','text/javascript'],'/manifest.webmanifest':['manifest.webmanifest','application/manifest+json'],'/sw.js':['sw.js','text/javascript'],'/icon.png':['icon.png','image/png']};
 const asset=assets[p];if(m!=='GET'||!asset)fail(404,'Not found.');res.writeHead(200,{'Content-Type':asset[1],'Cache-Control':'no-cache'});return res.end(readFileSync(join(root,'web',asset[0])));
 }
 // Cookie-authenticated browser requests are same-origin only; native clients use bearer auth.
 if(!['GET','HEAD'].includes(m)&&req.headers.origin){let origin;try{origin=new URL(req.headers.origin)}catch{fail(403,'Invalid origin.')}if(origin.host!==req.headers.host)fail(403,'Cross-origin request rejected.')}
 if(m==='GET'&&p==='/api/health')return json(res,200,{status:'ok',mode:'private-demo',database:'sqlite',live_services:false});
 if(m==='POST'&&p==='/api/auth/login'){
 throttle('login:'+req.socket.remoteAddress,40,60000);const b=await body(req,8000),email=str(b.email,'Email',150).toLowerCase(),password=str(b.password,'Password',128);
 const u=one('SELECT * FROM users WHERE email=?',email);if(!u||!checkPassword(password,u.password_hash))fail(401,'Invalid demo credentials.');
 const token=randomBytes(32).toString('hex');run('DELETE FROM sessions WHERE expires<?',Date.now());run('INSERT INTO sessions VALUES(?,?,?)',hash(token),u.id,Date.now()+8*3600000);
 return json(res,200,{user:publicUser(userByID(u.id)),token},{'Set-Cookie':`vn_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`});
 }
 const u=auth(req);throttle('user:'+u.id,400,60000);
 if(m==='POST'&&p==='/api/auth/logout'){run('DELETE FROM sessions WHERE token_hash=?',hash(getToken(req)));return json(res,200,{ok:true},{'Set-Cookie':'vn_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
 if(m==='GET'&&p==='/api/me')return json(res,200,{user:publicUser(u)});
 if(p==='/api/requests'&&m==='GET'){
 role(u,'client','advocate');if(u.role==='advocate')advocate(u);
 const rows=u.role==='client'?all('SELECT * FROM requests WHERE client_id=? ORDER BY updated_at DESC',u.id):all('SELECT * FROM requests WHERE office_id=? AND (advocate_id IS NULL OR advocate_id=?) ORDER BY updated_at DESC',u.office_id,u.id);
 return json(res,200,{requests:rows});
 }
 if(p==='/api/requests'&&m==='POST'){
 role(u,'client');const b=await body(req,12000);if(!u.office_id)fail(403,'No connected office.');if(b.consent!==true)fail(400,'Sharing consent is required.');if(!services.includes(b.service))fail(400,'Select a supported service.');
 const court=str(b.court,'Court',120),date=validDate(b.hearing_date),summary=str(b.summary,'Summary',1200,10),id='VN-'+randomUUID().slice(0,8).toUpperCase(),t=now();
 run('INSERT INTO requests(id,client_id,office_id,service,court,hearing_date,summary,status,consented_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,u.id,u.office_id,b.service,court,date,summary,'submitted',t,t,t);
 event(u,id,'submitted','Request shared with connected legal office.');return json(res,201,{request:detail(u,id)});
 }
 let match=p.match(/^\/api\/requests\/([A-Za-z0-9-]+)(?:\/(transition|messages|documents)(?:\/([A-Za-z0-9-]+))?)?$/);
 if(match){const [,id,sub,docId]=match;const r=visible(u,id);
 if(m==='GET'&&!sub)return json(res,200,{request:detail(u,id)});
 if(m==='POST'&&sub==='transition'&&!docId){
 const b=await body(req,12000);const target=b.status;let scope=r.scope,assigned=r.advocate_id;
 if(target==='proposed'){advocate(u);if(r.status!=='submitted'||b.reviewed!==true)fail(409,'Review conflicts and suitability before proposing.');scope=str(b.scope,'Scope',1500,10);assigned=u.id}
 else if(target==='declined'){advocate(u);if(r.status!=='submitted')fail(409,'Only new requests may be declined.');assigned=u.id}
 else if(target==='confirmed'){role(u,'client');if(r.status!=='proposed'||b.accepted!==true)fail(409,'Accept the proposed scope first.')}
 else if(target==='completed'){advocate(u);if(r.status!=='confirmed'||r.advocate_id!==u.id)fail(409,'Only assigned counsel may close a confirmed request.')}
 else if(target==='cancelled'){role(u,'client');if(!['submitted','proposed'].includes(r.status))fail(409,'Only unconfirmed requests may be cancelled.')}
 else fail(400,'Unsupported transition.');
 db.exec('BEGIN IMMEDIATE');try{const rr=run('UPDATE requests SET status=?,scope=?,advocate_id=?,updated_at=? WHERE id=? AND status=?',target,scope,assigned,now(),id,r.status);if(rr.changes!==1)fail(409,'Request changed. Refresh.');event(u,id,target,({proposed:'Scope proposed after review.',declined:'Office declined the request.',confirmed:'Client acknowledged proposed scope.',completed:'Assigned counsel recorded completion.',cancelled:'Client cancelled unconfirmed request.'})[target]);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 return json(res,200,{request:detail(u,id)});
 }
 if(m==='POST'&&sub==='messages'&&!docId){if(['completed','declined','cancelled'].includes(r.status))fail(409,'Request is closed.');const b=await body(req,12000);const content=str(b.body,'Message',1000);run('INSERT INTO messages(request_id,actor_id,body,created_at) VALUES(?,?,?,?)',id,u.id,content,now());audit(u,'message_sent',id);return json(res,201,{request:detail(u,id)})}
 if(m==='POST'&&sub==='documents'&&!docId){role(u,'client');if(['completed','declined','cancelled'].includes(r.status))fail(409,'Request is closed.');const b=await body(req);if(b.synthetic!==true)fail(400,'Only synthetic demo documents are allowed.');const name=str(b.name,'Name',80);if(!/^[a-zA-Z0-9 ._-]+\.txt$/i.test(name))fail(400,'Use a synthetic .txt filename.');const content=str(b.content,'Demo document',30000);const doc=randomUUID();run('INSERT INTO documents VALUES(?,?,?,?,?,?,?)',doc,id,u.id,name,content,Buffer.byteLength(content),now());audit(u,'document_added',id);return json(res,201,{request:detail(u,id)})}
 if(m==='GET'&&sub==='documents'&&docId){const d=one('SELECT id,name,content,size FROM documents WHERE id=? AND request_id=?',docId,id);if(!d)fail(404,'Document not found.');audit(u,'document_read',id);return json(res,200,{document:d})}
 fail(405,'Unsupported request method.');
 }
 if(p==='/api/tickets'&&m==='GET'){role(u,'client','advocate','admin');const tickets=u.role==='admin'?all('SELECT t.*,u.name requester FROM tickets t JOIN users u ON u.id=t.user_id ORDER BY t.updated_at DESC'):all('SELECT * FROM tickets WHERE user_id=? ORDER BY updated_at DESC',u.id);return json(res,200,{tickets})}
 if(p==='/api/tickets'&&m==='POST'){role(u,'client','advocate');const b=await body(req,12000);if(!categories.includes(b.category))fail(400,'Select a category.');const id='TKT-'+randomUUID().slice(0,8),t=now(),r=b.request_id?visible(u,str(b.request_id,'Request',40)):null;run('INSERT INTO tickets(id,user_id,request_id,category,body,created_at,updated_at) VALUES(?,?,?,?,?,?,?)',id,u.id,r?.id||null,b.category,str(b.body,'Concern',600,5),t,t);audit(u,'ticket_created',id);return json(res,201,{ticket:one('SELECT * FROM tickets WHERE id=?',id)})}
 match=p.match(/^\/api\/admin\/tickets\/([A-Za-z0-9-]+)\/resolve$/);
 if(match&&m==='POST'){role(u,'admin');const b=await body(req,8000),id=match[1],r=run("UPDATE tickets SET status='resolved',response=?,updated_at=? WHERE id=? AND status='open'",str(b.response,'Resolution',600,3),now(),id);if(r.changes!==1)fail(409,'Ticket not open.');audit(u,'ticket_resolved',id);return json(res,200,{ticket:one('SELECT * FROM tickets WHERE id=?',id)})}
 if(p==='/api/admin/overview'&&m==='GET'){role(u,'admin');return json(res,200,{requests:all('SELECT id,service,status,office_id,created_at,updated_at FROM requests ORDER BY updated_at DESC LIMIT 100'),advocates:all("SELECT id,name,email,office_id,verified FROM users WHERE role='advocate'"),metrics:{requests:one('SELECT count(*) n FROM requests').n,open_tickets:one("SELECT count(*) n FROM tickets WHERE status='open'").n,pending_verification:one("SELECT count(*) n FROM users WHERE role='advocate' AND verified=0").n},audit:all('SELECT a.id,u.name actor_name,a.action,a.target_id,a.created_at FROM audit a JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 100')})}
 match=p.match(/^\/api\/admin\/advocates\/([A-Za-z0-9-]+)\/verify$/);
 if(match&&m==='POST'){role(u,'admin');const b=await body(req,8000);if(b.reviewed!==true)fail(400,'Confirm synthetic evidence review.');const r=run("UPDATE users SET verified=1 WHERE id=? AND role='advocate' AND verified=0",match[1]);if(r.changes!==1)fail(409,'Candidate not pending.');audit(u,'demo_enrolment_reviewed',match[1]);return json(res,200,{ok:true})}
 fail(404,'Endpoint not found.');
 }catch(e){if(!(e instanceof HttpError))console.error(e);if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Unexpected server error.'});else res.end()}
 });
 server.on('close',()=>db.close());return {server,db};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';if(host!=='127.0.0.1'&&host!=='localhost')console.warn('DEMO ONLY: network access exposes seeded credentials. Use a trusted local development network, never public hosting.');
 const {server}=createApp();server.listen(port,host,()=>console.log(`VakeelNow demo: http://${host}:${port}`));for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
