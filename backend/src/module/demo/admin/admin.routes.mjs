import { fail,body } from '../../../utils/demo-http.mjs';
export async function adminRoutes(ctx) {
 const { req,res,p,m,u,role,all,run,one,audit,json }=ctx;
 const handledJson=(...args)=>{json(...args);return true};
 if(p==='/api/admin/overview'&&m==='GET'){role(u,'admin');return handledJson(res,200,{requests:all('SELECT id,service,status,office_id,created_at,updated_at FROM requests ORDER BY updated_at DESC LIMIT 100'),advocates:all("SELECT id,name,email,office_id,verified FROM users WHERE role='advocate'"),metrics:{requests:one('SELECT count(*) n FROM requests').n,open_tickets:one("SELECT count(*) n FROM tickets WHERE status='open'").n,pending_verification:one("SELECT count(*) n FROM users WHERE role='advocate' AND verified=0").n},audit:all('SELECT a.id,u.name actor_name,a.action,a.target_id,a.created_at FROM audit a JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 100')})}
 let match=p.match(/^\/api\/admin\/advocates\/([A-Za-z0-9-]+)\/verify$/);
 if(match&&m==='POST'){role(u,'admin');const b=await body(req,8000);if(b.reviewed!==true)fail(400,'Confirm synthetic evidence review.');const r=run("UPDATE users SET verified=1 WHERE id=? AND role='advocate' AND verified=0",match[1]);if(r.changes!==1)fail(409,'Candidate not pending.');audit(u,'demo_enrolment_reviewed',match[1]);return handledJson(res,200,{ok:true})}

 return false;
}
