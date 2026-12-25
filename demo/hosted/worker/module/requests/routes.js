async function requestsRoutes({req,p,m,u,s,save}){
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
 return null;
}
