const user=(key,state)=>roles[key]?{...roles[key],...(key==='pending'?{verified:state.pendingVerified}:{})}:null;
const audit=(s,u,action,id)=>{s.audit.unshift({id:uuid(),actor_id:u.id,actor_name:u.name,action,target_id:id,created_at:now()});s.audit=s.audit.slice(0,250)};
const event=(s,u,r,kind,detail)=>{r.events.push({id:uuid(),actor_id:u.id,actor_name:u.name,kind,detail,created_at:now()});audit(s,u,kind,r.id)};
const allowed=(u,r)=>u.role==='client'?r.client_id===u.id:u.role==='advocate'&&u.verified&&r.office_id===u.office_id&&(!r.advocate_id||r.advocate_id===u.id);
const visible=(u,s,id)=>{const r=s.requests.find(x=>x.id===id);assert(r&&allowed(u,r),404,'Request not found.');return r};
const strip=r=>{const {events,messages,documents,...summary}=r;return summary};
const detail=r=>({...r,client_name:name(r.client_id),advocate_name:r.advocate_id?name(r.advocate_id):null,documents:r.documents.map(({content,...others})=>others)});
