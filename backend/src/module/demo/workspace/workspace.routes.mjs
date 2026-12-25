import {body,fail,now} from '../../../utils/demo-http.mjs';
import {answerWorkspaceQuestion} from '../../tenant/assistant/assistant.service.mjs';
import {normalizeTask,nextTaskStatus} from '../../tenant/tasks/tasks.domain.mjs';
import {ApiError,UUID} from '../../tenant/requests/requests.domain.mjs';
const allowedKeys=(b,keys)=>{if(Object.keys(b).some(k=>!keys.includes(k)))fail(400,'Unexpected field.')};
export async function workspaceRoutes(ctx){
 const {p,m,u,req,res,json,advocate,one,all,run,db,audit,throttle}=ctx;
 const send=(status,data)=>{json(res,status,data);return true};
 if(p==='/api/assistant/query'&&m==='POST'){
   if(u.role==='advocate')advocate(u);
   throttle('assistant:'+u.id,30,60000);
   const b=await body(req,4096);allowedKeys(b,['question','syntheticOnly']);
   if(b.syntheticOnly!==true||typeof b.question!=='string'||b.question.trim().length<3||b.question.length>500)fail(400,'Provide a fictional workspace question (3–500 characters).');
   return send(200,answerWorkspaceQuestion({role:u.role==='admin'?'operator':u.role,verified:!!u.verified},b.question));
 }
 if(p!=='/api/tasks'&&!p.startsWith('/api/tasks/'))return false;
 advocate(u);
 const assigned=id=>one('SELECT id FROM requests WHERE id=? AND office_id=? AND advocate_id=?',id,u.office_id,u.id);
 const visible=id=>one('SELECT t.* FROM demo_tasks t JOIN requests r ON r.id=t.matter_id WHERE t.id=? AND t.owner_id=? AND r.office_id=? AND r.advocate_id=?',id,u.id,u.office_id,u.id);
 try{
  if(p==='/api/tasks'&&m==='GET'){
   const tasks=all('SELECT t.* FROM demo_tasks t JOIN requests r ON r.id=t.matter_id WHERE t.owner_id=? AND r.office_id=? AND r.advocate_id=? ORDER BY t.updated_at DESC,t.id DESC LIMIT 101',u.id,u.office_id,u.id);
   const matters=all('SELECT id,service FROM requests WHERE office_id=? AND advocate_id=? ORDER BY updated_at DESC LIMIT 100',u.office_id,u.id);
   return send(200,{tasks:tasks.slice(0,100),truncated:tasks.length>100,matters});
  }
  if(p==='/api/tasks'&&m==='POST'){
   const b=await body(req,4096);allowedKeys(b,['id','matterId','title','priority','dueDate','syntheticOnly']);
   const x=normalizeTask(b,/^VN-[A-F0-9]{8}$/);
   if(!assigned(x.matterId))fail(404,'Assigned matter not found.');
   const old=visible(x.id);
   if(old){if(old.matter_id!==x.matterId||old.title!==x.title||old.priority!==x.priority||old.due_date!==x.dueDate)fail(409,'Task reference already used.');return send(200,{task:old,replayed:true})}
   db.exec('BEGIN IMMEDIATE');try{
     if(one('SELECT id FROM demo_tasks WHERE id=?',x.id))fail(409,'Task reference already used.');
     run('INSERT INTO demo_tasks(id,matter_id,owner_id,title,priority,due_date,updated_at) VALUES(?,?,?,?,?,?,?)',x.id,x.matterId,u.id,x.title,x.priority,x.dueDate,now());
     audit(u,'task_created',x.id);db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   return send(201,{task:visible(x.id),replayed:false});
  }
  const match=p.match(/^\/api\/tasks\/([^/]+)\/transitions$/);
  if(match&&m==='POST'){
    if(!UUID.test(match[1]))fail(400,'Invalid task reference.');
    const b=await body(req,4096);allowedKeys(b,['status','version']);
    db.exec('BEGIN IMMEDIATE');try{
      const row=visible(match[1]);if(!row)fail(404,'Task not found.');
      const status=nextTaskStatus(row,b);
      if(run('UPDATE demo_tasks SET status=?,version=version+1,updated_at=? WHERE id=? AND version=?',status,now(),row.id,row.version).changes!==1)fail(409,'Task changed. Refresh.');
      audit(u,'task_'+status,row.id);db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e}
    return send(200,{task:visible(match[1])});
  }
  fail(404,'Endpoint not found.');
 }catch(e){if(e instanceof ApiError)fail(e.status,e.message);throw e}
}
