async function supportRoutes({req,p,m,u,s,save}){
 if(p==='/api/tickets'&&m==='GET'){return json(200,{tickets:s.tickets.filter(t=>u.role==='admin'||t.user_id===u.id).map(t=>({...t,requester:name(t.user_id)})).sort((a,b)=>b.updated_at.localeCompare(a.updated_at))})}
 if(p==='/api/tickets'&&m==='POST'){role(u,'client','advocate');const b=await body(req);assert(cats.includes(b.category),400,'Select a category.');assert(s.tickets.length<100,409,'Demo support limit reached.');if(b.request_id)visible(u,s,b.request_id);const t={id:'TKT-'+uuid().slice(0,8),user_id:u.id,request_id:b.request_id||null,category:b.category,body:string(b.body,'Concern',600,5),status:'open',response:'',created_at:now(),updated_at:now()};s.tickets.push(t);audit(s,u,'ticket_created',t.id);await save();return json(201,{ticket:t})}
 const ticketMatch=p.match(/^\/api\/admin\/tickets\/([A-Za-z0-9-]+)\/resolve$/);
 if(ticketMatch&&m==='POST'){role(u,'admin');const b=await body(req),t=s.tickets.find(x=>x.id===ticketMatch[1]);assert(t&&t.status==='open',409,'Ticket not open.');t.response=string(b.response,'Resolution',600,3);t.status='resolved';t.updated_at=now();audit(s,u,'ticket_resolved',t.id);await save();return json(200,{ticket:t})}
 return null;
}
