import { randomUUID } from 'node:crypto';
import { now,services,fail,str,validDate,body } from '../../../utils/demo-http.mjs';
export async function requestsRoutes(ctx) {
 const { req,res,p,m,u,role,advocate,all,run,detail,visible,event,db,one,audit,json }=ctx;
 const handledJson=(...args)=>{json(...args);return true};
 if(p==='/api/requests'&&m==='GET'){
 role(u,'client','advocate');if(u.role==='advocate')advocate(u);
 const rows=u.role==='client'?all('SELECT * FROM requests WHERE client_id=? ORDER BY updated_at DESC',u.id):all('SELECT * FROM requests WHERE office_id=? AND (advocate_id IS NULL OR advocate_id=?) ORDER BY updated_at DESC',u.office_id,u.id);
 return handledJson(res,200,{requests:rows});
 }
 if(p==='/api/requests'&&m==='POST'){
 role(u,'client');const b=await body(req,12000);if(!u.office_id)fail(403,'No connected office.');if(b.consent!==true)fail(400,'Sharing consent is required.');if(!services.includes(b.service))fail(400,'Select a supported service.');
 const court=str(b.court,'Court',120),date=validDate(b.hearing_date),summary=str(b.summary,'Summary',1200,10),id='VN-'+randomUUID().slice(0,8).toUpperCase(),t=now();
 run('INSERT INTO requests(id,client_id,office_id,service,court,hearing_date,summary,status,consented_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,u.id,u.office_id,b.service,court,date,summary,'submitted',t,t,t);
 event(u,id,'submitted','Request shared with connected legal office.');return handledJson(res,201,{request:detail(u,id)});
 }
 let match=p.match(/^\/api\/requests\/([A-Za-z0-9-]+)(?:\/(transition|messages|documents)(?:\/([A-Za-z0-9-]+))?)?$/);
 if(match){const [,id,sub,docId]=match;const r=visible(u,id);
 if(m==='GET'&&!sub)return handledJson(res,200,{request:detail(u,id)});
 if(m==='POST'&&sub==='transition'&&!docId){
 const b=await body(req,12000);const target=b.status;let scope=r.scope,assigned=r.advocate_id;
 if(target==='proposed'){advocate(u);if(r.status!=='submitted'||b.reviewed!==true)fail(409,'Review conflicts and suitability before proposing.');scope=str(b.scope,'Scope',1500,10);assigned=u.id}
 else if(target==='declined'){advocate(u);if(r.status!=='submitted')fail(409,'Only new requests may be declined.');assigned=u.id}
 else if(target==='confirmed'){role(u,'client');if(r.status!=='proposed'||b.accepted!==true)fail(409,'Accept the proposed scope first.')}
 else if(target==='completed'){advocate(u);if(r.status!=='confirmed'||r.advocate_id!==u.id)fail(409,'Only assigned counsel may close a confirmed request.')}
 else if(target==='cancelled'){role(u,'client');if(!['submitted','proposed'].includes(r.status))fail(409,'Only unconfirmed requests may be cancelled.')}
 else fail(400,'Unsupported transition.');
 db.exec('BEGIN IMMEDIATE');try{const rr=run('UPDATE requests SET status=?,scope=?,advocate_id=?,updated_at=? WHERE id=? AND status=?',target,scope,assigned,now(),id,r.status);if(rr.changes!==1)fail(409,'Request changed. Refresh.');event(u,id,target,({proposed:'Scope proposed after review.',declined:'Office declined the request.',confirmed:'Client acknowledged proposed scope.',completed:'Assigned counsel recorded completion.',cancelled:'Client cancelled unconfirmed request.'})[target]);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 return handledJson(res,200,{request:detail(u,id)});
 }
 if(m==='POST'&&sub==='messages'&&!docId){if(['completed','declined','cancelled'].includes(r.status))fail(409,'Request is closed.');const b=await body(req,12000);const content=str(b.body,'Message',1000);run('INSERT INTO messages(request_id,actor_id,body,created_at) VALUES(?,?,?,?)',id,u.id,content,now());audit(u,'message_sent',id);return handledJson(res,201,{request:detail(u,id)})}
 if(m==='POST'&&sub==='documents'&&!docId){role(u,'client');if(['completed','declined','cancelled'].includes(r.status))fail(409,'Request is closed.');const b=await body(req);if(b.synthetic!==true)fail(400,'Only synthetic demo documents are allowed.');const name=str(b.name,'Name',80);if(!/^[a-zA-Z0-9 ._-]+\.txt$/i.test(name))fail(400,'Use a synthetic .txt filename.');const content=str(b.content,'Demo document',30000);const doc=randomUUID();run('INSERT INTO documents VALUES(?,?,?,?,?,?,?)',doc,id,u.id,name,content,Buffer.byteLength(content),now());audit(u,'document_added',id);return handledJson(res,201,{request:detail(u,id)})}
 if(m==='GET'&&sub==='documents'&&docId){const d=one('SELECT id,name,content,size FROM documents WHERE id=? AND request_id=?',docId,id);if(!d)fail(404,'Document not found.');audit(u,'document_read',id);return handledJson(res,200,{document:d})}
 fail(405,'Unsupported request method.');
 }

 return false;
}
