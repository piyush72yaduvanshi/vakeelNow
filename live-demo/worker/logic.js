/** Private synthetic demo. Platform identity is the security boundary; role selection is simulated. */
const roles={
 client:{id:'client-1',email:'client@vakeelnow.demo',name:'Aarav (Demo)',role:'client',office_id:'office-jhs',office_name:'Demo Legal Office',verified:true},
 advocate:{id:'advocate-1',email:'advocate@vakeelnow.demo',name:'Adv. Meera (Demo)',role:'advocate',office_id:'office-jhs',office_name:'Demo Legal Office',verified:true},
 admin:{id:'admin-1',email:'admin@vakeelnow.demo',name:'Operations (Demo)',role:'admin',office_id:null,office_name:null,verified:true},
 pending:{id:'pending-1',email:'pending@vakeelnow.demo',name:'Adv. Review Candidate',role:'advocate',office_id:'office-jhs',office_name:'Demo Legal Office',verified:false},
 other:{id:'client-2',email:'other@vakeelnow.demo',name:'Other Client (Demo)',role:'client',office_id:'office-lko',office_name:'Demo North Office',verified:true},
 north:{id:'advocate-2',email:'north@vakeelnow.demo',name:'North Counsel (Demo)',role:'advocate',office_id:'office-lko',office_name:'Demo North Office',verified:true},
};
const svc=['Court-day assistance','Consultation','Document review'];
const cats=['Request issue','Privacy concern','Account issue','Other'];
const now=()=>new Date().toISOString();
const uuid=()=>crypto.randomUUID();
const closed=s=>['completed','declined','cancelled'].includes(s);
class HttpErr extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,msg)=>{throw new HttpErr(status,msg)};
const assert=(ok,status,msg)=>{if(!ok)fail(status,msg)};
const string=(v,n,max,min=1)=>{assert(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max,400,n+' must be '+min+'–'+max+' characters.');return v.trim()};
const dateCheck=v=>{assert(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,400,'Select a valid date.');return v};
const role=(u,...allowed)=>assert(allowed.includes(u.role),403,'This demo role cannot perform that action.');
const verified=u=>{role(u,'advocate');assert(u.verified,403,'Demo advocate review is pending.')};
const name=id=>Object.values(roles).find(x=>x.id===id)?.name||'Demo actor';
function seed(){
 const time=now(),day=new Date(Date.now()+86400000).toISOString().slice(0,10);
 const request=(id,service,status,summary,scope='',aid=null)=>({id,client_id:'client-1',office_id:'office-jhs',advocate_id:aid,service,court:'Jhansi District Court',hearing_date:day,summary,scope,status,consented_at:time,created_at:time,updated_at:time,events:[{id:uuid(),actor_id:'client-1',actor_name:name('client-1'),kind:'submitted',detail:'Request shared with connected legal office.',created_at:time}],messages:[],documents:[]});
 const a=request('VN-DEMO-101','Court-day assistance','submitted','Fictional court-day request: regular counsel may be unavailable for tomorrow’s hearing.');
 a.documents.push({id:'demo-doc-1',name:'synthetic-hearing-note.txt',content:'Fictional hearing note. No real case or person is involved.',size:55,created_at:time});
 const b=request('VN-DEMO-102','Consultation','proposed','Fictional consultation about a routine matter.','Discuss general procedural options and review the simulated context.','advocate-1');b.events.push({id:uuid(),actor_id:'advocate-1',actor_name:name('advocate-1'),kind:'proposed',detail:'Scope proposed after demo review.',created_at:time});
 const c=request('VN-DEMO-103','Document review','completed','Fictional document review activity.','Review the synthetic document.', 'advocate-1');for(const [k,text,id] of [['proposed','Scope reviewed.','advocate-1'],['confirmed','Client confirmed demo scope.','client-1'],['completed','Demo service completed.','advocate-1']])c.events.push({id:uuid(),actor_id:id,actor_name:name(id),kind:k,detail:text,created_at:time});
 return {requests:[a,b,c],tickets:[{id:'TKT-DEMO-01',user_id:'client-1',request_id:null,category:'Account issue',body:'Fictional question about tracking a demo request.',status:'open',response:'',created_at:time,updated_at:time}],audit:[{id:uuid(),actor_id:'client-1',actor_name:name('client-1'),action:'demo_workspace_initialized',target_id:'VN-DEMO-101',created_at:time}],pendingVerified:false};
}
async function stateFor(env,owner){
 const db=env.DB;
 let row=await db.prepare('SELECT revision,payload FROM demo_state WHERE owner_id=?').bind(owner).first();
 if(!row){await db.prepare('INSERT OR IGNORE INTO demo_state(owner_id,revision,payload) VALUES(?,0,?)').bind(owner,JSON.stringify(seed())).run();row=await db.prepare('SELECT revision,payload FROM demo_state WHERE owner_id=?').bind(owner).first();}
 assert(row,500,'Unable to initialise demo.');return {state:JSON.parse(row.payload),revision:row.revision};
}
async function commit(env,owner,revision,state){const r=await env.DB.prepare('UPDATE demo_state SET payload=?,revision=revision+1 WHERE owner_id=? AND revision=?').bind(JSON.stringify(state),owner,revision).run();assert(r.meta.changes===1,409,'Demo data changed in another tab. Refresh and try again.')}
const user=(key,state)=>roles[key]?{...roles[key],...(key==='pending'?{verified:state.pendingVerified}:{})}:null;
const audit=(s,u,action,id)=>{s.audit.unshift({id:uuid(),actor_id:u.id,actor_name:u.name,action,target_id:id,created_at:now()});s.audit=s.audit.slice(0,250)};
const event=(s,u,r,kind,detail)=>{r.events.push({id:uuid(),actor_id:u.id,actor_name:u.name,kind,detail,created_at:now()});audit(s,u,kind,r.id)};
const allowed=(u,r)=>u.role==='client'?r.client_id===u.id:u.role==='advocate'&&u.verified&&r.office_id===u.office_id&&(!r.advocate_id||r.advocate_id===u.id);
const visible=(u,s,id)=>{const r=s.requests.find(x=>x.id===id);assert(r&&allowed(u,r),404,'Request not found.');return r};
const strip=r=>{const {events,messages,documents,...summary}=r;return summary};
const detail=r=>({...r,client_name:name(r.client_id),advocate_name:r.advocate_id?name(r.advocate_id):null,documents:r.documents.map(({content,...others})=>others)});
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
async function body(req){assert((Number(req.headers.get('content-length'))||0)<=120000,413,'Payload too large.');const str=await req.text();assert(str.length<=120000,413,'Payload too large.');let b;try{b=JSON.parse(str||'{}')}catch{fail(400,'Invalid JSON body.')}assert(b&&typeof b==='object'&&!Array.isArray(b),400,'Invalid JSON body.');return b}
export async function api(req,env){
 try{
 const url=new URL(req.url),p=url.pathname,m=req.method;
 if(p==='/api/health'&&m==='GET')return json(200,{status:'ok',mode:'private-live-demo',database:'D1',live_services:false});
 const owner=req.headers.get('oai-authenticated-user-id');assert(owner,401,'Sign in to the private ChatGPT Site first.');
 if(!['GET','HEAD'].includes(m)&&req.headers.get('origin'))assert(req.headers.get('origin')===url.origin,403,'Cross-origin request rejected.');
 const {state:s,revision}=await stateFor(env,owner);const save=()=>commit(env,owner,revision,s);
 if(p==='/api/auth/login'&&m==='POST'){const b=await body(req);const key=Object.keys(roles).find(k=>roles[k].email===b.email);assert(key,400,'Choose a demo role.');return json(200,{role:key,user:user(key,s)})}
 const key=req.headers.get('x-demo-role');const u=user(key,s);assert(u,401,'Choose a demo role.');
 if(p==='/api/auth/logout'&&m==='POST')return json(200,{ok:true});
 if(p==='/api/me'&&m==='GET')return json(200,{user:u});
 if(p==='/api/reset'&&m==='POST'){const b=await body(req);assert(b.confirm===true,400,'Confirm fictional reset.');await commit(env,owner,revision,seed());return json(200,{ok:true})}
 if(p==='/api/requests'&&m==='GET'){role(u,'client','advocate');if(u.role==='advocate')verified(u);return json(200,{requests:s.requests.filter(r=>allowed(u,r)).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).map(strip)})}
 if(p==='/api/requests'&&m==='POST'){
 role(u,'client');const b=await body(req);assert(b.consent===true,400,'Sharing consent is required.');assert(svc.includes(b.service),400,'Select a supported service.');assert(s.requests.length<150,409,'Demo request limit reached; reset from Profile.');
 const t=now(),r={id:'VN-'+uuid().slice(0,8).toUpperCase(),client_id:u.id,office_id:u.office_id,advocate_id:null,service:b.service,court:string(b.court,'Court',120),hearing_date:dateCheck(b.hearing_date),summary:string(b.summary,'Fictional summary',1200,10),scope:'',status:'submitted',consented_at:t,created_at:t,updated_at:t,events:[],messages:[],documents:[]};s.requests.unshift(r);event(s,u,r,'submitted','Request shared with connected legal office.');await save();return json(201,{request:detail(r)});
 }
 const match=p.match(/^\/api\/requests\/([A-Za-z0-9-]+)(?:\/(transition|messages|documents)(?:\/([A-Za-z0-9-]+))?)?$/);
 if(match){const [,id,sub,docId]=match,r=visible(u,s,id);
 if(m==='GET'&&!sub)return json(200,{request:detail(r)});
 if(m==='POST'&&sub==='transition'&&!docId){
 const b=await body(req),target=b.status;
 if(target==='proposed'){verified(u);assert(r.status==='submitted'&&b.reviewed===true,409,'Complete conflict and suitability review first.');r.scope=string(b.scope,'Scope',1500,10);r.advocate_id=u.id}
 else if(target==='declined'){verified(u);assert(r.status==='submitted',409,'Only new requests may be declined.');r.advocate_id=u.id}
 else if(target==='confirmed'){role(u,'client');assert(r.status==='proposed'&&b.accepted===true,409,'Accept the proposed scope first.')}
 else if(target==='completed'){verified(u);assert(r.status==='confirmed'&&r.advocate_id===u.id,409,'Assigned counsel must complete a confirmed request.')}
 else if(target==='cancelled'){role(u,'client');assert(['submitted','proposed'].includes(r.status),409,'Only unconfirmed requests may be cancelled.')}
 else fail(400,'Unsupported transition.');
 r.status=target;r.updated_at=now();event(s,u,r,target,{proposed:'Scope proposed after demo review.',declined:'Office declined the request.',confirmed:'Client acknowledged proposed scope.',completed:'Assigned counsel recorded completion.',cancelled:'Client cancelled unconfirmed request.'}[target]);await save();return json(200,{request:detail(r)})
 }
 if(m==='POST'&&sub==='messages'&&!docId){assert(!closed(r.status),409,'Request is closed.');assert(r.messages.length<100,409,'Demo message limit reached.');const b=await body(req);r.messages.push({id:uuid(),actor_id:u.id,actor_name:u.name,body:string(b.body,'Message',1000),created_at:now()});audit(s,u,'message_sent',id);await save();return json(201,{request:detail(r)})}
 if(m==='POST'&&sub==='documents'&&!docId){role(u,'client');assert(!closed(r.status),409,'Request is closed.');assert(r.documents.length<8,409,'Demo document limit reached.');const b=await body(req);assert(b.synthetic===true,400,'Only fictional text documents are permitted.');const n=string(b.name,'Filename',80);assert(/^[a-zA-Z0-9 ._-]+\.txt$/i.test(n),400,'Use a synthetic .txt filename.');const content=string(b.content,'Fictional text',4000);r.documents.push({id:uuid(),actor_id:u.id,name:n,content,size:new TextEncoder().encode(content).length,created_at:now()});audit(s,u,'document_added',id);await save();return json(201,{request:detail(r)})}
 if(m==='GET'&&sub==='documents'&&docId){const d=r.documents.find(x=>x.id===docId);assert(d,404,'Document not found.');audit(s,u,'document_read',id);await save();return json(200,{document:d})}
 fail(405,'Unsupported request method.');
 }
 if(p==='/api/tickets'&&m==='GET'){return json(200,{tickets:s.tickets.filter(t=>u.role==='admin'||t.user_id===u.id).map(t=>({...t,requester:name(t.user_id)})).sort((a,b)=>b.updated_at.localeCompare(a.updated_at))})}
 if(p==='/api/tickets'&&m==='POST'){role(u,'client','advocate');const b=await body(req);assert(cats.includes(b.category),400,'Select a category.');assert(s.tickets.length<100,409,'Demo support limit reached.');if(b.request_id)visible(u,s,b.request_id);const t={id:'TKT-'+uuid().slice(0,8),user_id:u.id,request_id:b.request_id||null,category:b.category,body:string(b.body,'Concern',600,5),status:'open',response:'',created_at:now(),updated_at:now()};s.tickets.push(t);audit(s,u,'ticket_created',t.id);await save();return json(201,{ticket:t})}
 const ticketMatch=p.match(/^\/api\/admin\/tickets\/([A-Za-z0-9-]+)\/resolve$/);
 if(ticketMatch&&m==='POST'){role(u,'admin');const b=await body(req),t=s.tickets.find(x=>x.id===ticketMatch[1]);assert(t&&t.status==='open',409,'Ticket not open.');t.response=string(b.response,'Resolution',600,3);t.status='resolved';t.updated_at=now();audit(s,u,'ticket_resolved',t.id);await save();return json(200,{ticket:t})}
 if(p==='/api/admin/overview'&&m==='GET'){role(u,'admin');return json(200,{requests:s.requests.map(r=>({id:r.id,service:r.service,status:r.status,office_id:r.office_id,created_at:r.created_at,updated_at:r.updated_at})),advocates:['advocate','pending','north'].map(k=>user(k,s)),metrics:{requests:s.requests.length,open_tickets:s.tickets.filter(t=>t.status==='open').length,pending_verification:s.pendingVerified?0:1},audit:s.audit.slice(0,100)})}
 if(p==='/api/admin/advocates/pending-1/verify'&&m==='POST'){role(u,'admin');const b=await body(req);assert(b.reviewed===true,400,'Confirm fictional review.');assert(!s.pendingVerified,409,'Candidate already reviewed.');s.pendingVerified=true;audit(s,u,'demo_enrolment_reviewed','pending-1');await save();return json(200,{ok:true})}
 return json(404,{error:'Endpoint not found.'})
 }catch(e){if(!(e instanceof HttpErr))console.error('Demo API error',e.message);return json(e.status||500,{error:e.status?e.message:'Unexpected demo server error.'})}
}
