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
