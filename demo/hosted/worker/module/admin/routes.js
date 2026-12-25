async function adminRoutes({req,p,m,u,s,save}){
 if(p==='/api/admin/overview'&&m==='GET'){role(u,'admin');return json(200,{requests:s.requests.map(r=>({id:r.id,service:r.service,status:r.status,office_id:r.office_id,created_at:r.created_at,updated_at:r.updated_at})),advocates:['advocate','pending','north'].map(k=>user(k,s)),metrics:{requests:s.requests.length,open_tickets:s.tickets.filter(t=>t.status==='open').length,pending_verification:s.pendingVerified?0:1},audit:s.audit.slice(0,100)})}
 if(p==='/api/admin/advocates/pending-1/verify'&&m==='POST'){role(u,'admin');const b=await body(req);assert(b.reviewed===true,400,'Confirm fictional review.');assert(!s.pendingVerified,409,'Candidate already reviewed.');s.pendingVerified=true;audit(s,u,'demo_enrolment_reviewed','pending-1');await save();return json(200,{ok:true})}
 return null;
}
