// Platform identity already selects a private fictional workspace. Never use
// this adapter as real identity or external inference for customer documents.
const workStatuses={todo:['in_progress'],in_progress:['todo','review'],review:['in_progress','done'],done:['review']};
const taskRef=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function workFields(b,keys){assert(Object.keys(b).every(k=>keys.includes(k)),400,'Unexpected field.')}
async function workspaceRoutes({req,p,m,u,s,save}){
 if(p==='/api/assistant/query'&&m==='POST'){
  if(u.role==='advocate')verified(u);
  const b=await body(req);workFields(b,['question','syntheticOnly']);
  assert(b.syntheticOnly===true,400,'Confirm fictional information.');
  const question=string(b.question,'Question',500,3);
  // Shared source function bundled from backend; no external calls or logs.
  return json(200,answerWorkspaceQuestion({role:u.role==='admin'?'operator':u.role,verified:u.verified},question));
 }
 if(p!=='/api/tasks'&&!p.startsWith('/api/tasks/'))return null;
 verified(u);s.tasks??=[];
 const assigned=s.requests.filter(r=>r.office_id===u.office_id&&r.advocate_id===u.id);
 const owns=t=>t.owner_id===u.id&&assigned.some(r=>r.id===t.matter_id);
 if(p==='/api/tasks'&&m==='GET'){
  const list=s.tasks.filter(owns).sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
  return json(200,{tasks:list.slice(0,100),matters:assigned.slice(0,100).map(r=>({id:r.id,service:r.service})),truncated:list.length>100});
 }
 if(p==='/api/tasks'&&m==='POST'){
  const b=await body(req);workFields(b,['id','matterId','title','priority','dueDate','syntheticOnly']);
  assert(typeof b.id==='string'&&taskRef.test(b.id)&&b.syntheticOnly===true,400,'Invalid fictional task.');
  assert(assigned.some(r=>r.id===b.matterId),404,'Assigned matter not found.');
  const title=string(b.title,'Title',120,3);assert(['low','normal','high','urgent'].includes(b.priority),400,'Choose a priority.');
  const due=b.dueDate==null?null:dateCheck(b.dueDate);
  const old=s.tasks.find(t=>t.id===b.id);
  if(old){assert(owns(old)&&old.title===title&&old.matter_id===b.matterId&&old.priority===b.priority&&old.due_date===due,409,'Task reference already used.');return json(200,{task:old,replayed:true})}
  assert(s.tasks.length<1000,409,'Demo task capacity reached. Reset the fictional workspace.');
  const task={id:b.id,matter_id:b.matterId,owner_id:u.id,title,priority:b.priority,due_date:due,status:'todo',version:1,updated_at:now()};
  s.tasks.push(task);audit(s,u,'task_created',task.id);await save();return json(201,{task,replayed:false});
 }
 const match=p.match(/^\/api\/tasks\/([^/]+)\/transitions$/);
 if(match&&m==='POST'){
  const b=await body(req);workFields(b,['status','version']);
  const task=s.tasks.find(t=>t.id===match[1]&&owns(t));assert(task,404,'Task not found.');
  assert(task.version===b.version&&workStatuses[task.status]?.includes(b.status),409,'Refresh task or choose a valid transition.');
  task.status=b.status;task.version++;task.updated_at=now();audit(s,u,'task_'+task.status,task.id);await save();return json(200,{task});
 }
 return json(404,{error:'Endpoint not found.'});
}
