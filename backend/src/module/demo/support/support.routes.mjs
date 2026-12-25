import { randomUUID } from 'node:crypto';
import { now,categories,fail,str,body } from '../../../utils/demo-http.mjs';
export async function supportRoutes(ctx) {
 const { req,res,p,m,u,role,all,run,visible,audit,one,json }=ctx;
 const handledJson=(...args)=>{json(...args);return true};
 if(p==='/api/tickets'&&m==='GET'){role(u,'client','advocate','admin');const tickets=u.role==='admin'?all('SELECT t.*,u.name requester FROM tickets t JOIN users u ON u.id=t.user_id ORDER BY t.updated_at DESC'):all('SELECT * FROM tickets WHERE user_id=? ORDER BY updated_at DESC',u.id);return handledJson(res,200,{tickets})}
 if(p==='/api/tickets'&&m==='POST'){role(u,'client','advocate');const b=await body(req,12000);if(!categories.includes(b.category))fail(400,'Select a category.');const id='TKT-'+randomUUID().slice(0,8),t=now(),r=b.request_id?visible(u,str(b.request_id,'Request',40)):null;run('INSERT INTO tickets(id,user_id,request_id,category,body,created_at,updated_at) VALUES(?,?,?,?,?,?,?)',id,u.id,r?.id||null,b.category,str(b.body,'Concern',600,5),t,t);audit(u,'ticket_created',id);return handledJson(res,201,{ticket:one('SELECT * FROM tickets WHERE id=?',id)})}
 let match=p.match(/^\/api\/admin\/tickets\/([A-Za-z0-9-]+)\/resolve$/);
 if(match&&m==='POST'){role(u,'admin');const b=await body(req,8000),id=match[1],r=run("UPDATE tickets SET status='resolved',response=?,updated_at=? WHERE id=? AND status='open'",str(b.response,'Resolution',600,3),now(),id);if(r.changes!==1)fail(409,'Ticket not open.');audit(u,'ticket_resolved',id);return handledJson(res,200,{ticket:one('SELECT * FROM tickets WHERE id=?',id)})}

 return false;
}
