import {requireCondition,pageLimit} from '../requests/requests.domain.mjs';
import {normalizeTask,requireCounsel,nextTaskStatus} from './tasks.domain.mjs';
// Serialize same-task mutations across API processes before taking matter or task locks.
 // The lock is released automatically at transaction end. Hash collisions only serialize unrelated writes.
async function lockTask(db,id){
  await db.query("SELECT pg_advisory_xact_lock(17285005,hashtext($1::uuid::text))",[id]);
}
const fields='id,matter_id,title,priority,due_date,status,version,created_at,updated_at';
export class TaskRepository {
  constructor(requestRepository){this.repo=requestRepository}
  async transaction(identity,officeId,work){
    return this.repo.transaction(identity,officeId,async(db,actor)=>{
      requireCounsel(actor);
      await db.query("SELECT set_config('vakeelnow.actor_id',$1,true)",[actor.userId]);
      return work(db,actor);
    });
  }
  async list(identity,officeId,limit){
    const count=pageLimit(limit);
    return this.transaction(identity,officeId,async(db,a)=>{
      const rows=(await db.query(`SELECT ${fields} FROM counsel_tasks t WHERE t.office_id=$1 AND t.owner_id=$2 AND EXISTS
       (SELECT 1 FROM assistance_requests r WHERE r.office_id=t.office_id AND r.id=t.matter_id AND r.advocate_id=t.owner_id)
       ORDER BY updated_at DESC,id DESC LIMIT $3`,[officeId,a.userId,count+1])).rows;
      return {tasks:rows.slice(0,count),truncated:rows.length>count};
    });
  }
  async create(identity,officeId,input){
    const x=normalizeTask(input);
    return this.transaction(identity,officeId,async(db,a)=>{
      await lockTask(db,x.id);
      const matter=(await db.query('SELECT id FROM assistance_requests WHERE office_id=$1 AND id=$2 AND advocate_id=$3 FOR SHARE',[officeId,x.matterId,a.userId])).rows[0];
      requireCondition(matter,404,'NOT_FOUND','Assigned matter not found.');
      const result=await db.query(`INSERT INTO counsel_tasks(id,office_id,matter_id,owner_id,title,priority,due_date)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING RETURNING ${fields}`,[x.id,officeId,x.matterId,a.userId,x.title,x.priority,x.dueDate]);
      const row=result.rows[0];
      if(row){
        await db.query('INSERT INTO counsel_task_events(office_id,task_id,actor_id,version,status) VALUES($1,$2,$3,$4,$5)',[officeId,row.id,a.userId,row.version,row.status]);
        return {task:row,replayed:false};
      }
      const old=(await db.query(`SELECT ${fields},to_char(due_date,'YYYY-MM-DD') AS due_text FROM counsel_tasks WHERE id=$1 AND office_id=$2 AND owner_id=$3`,[x.id,officeId,a.userId])).rows[0];
      requireCondition(old&&old.matter_id===x.matterId&&old.title===x.title&&old.priority===x.priority&&old.due_text===x.dueDate,409,'TASK_CONFLICT','Task reference already used.');
      const {due_text,...task}=old;return {task,replayed:true};
    });
  }
  async move(identity,officeId,id,input){
    return this.transaction(identity,officeId,async(db,a)=>{
      await lockTask(db,id);
      const row=(await db.query(`SELECT ${fields} FROM counsel_tasks t WHERE office_id=$1 AND owner_id=$2 AND id=$3 AND EXISTS
        (SELECT 1 FROM assistance_requests r WHERE r.office_id=t.office_id AND r.id=t.matter_id AND r.advocate_id=t.owner_id FOR SHARE) FOR UPDATE`,[officeId,a.userId,id])).rows[0];
      requireCondition(row,404,'NOT_FOUND','Task not found.');
      const status=nextTaskStatus(row,input);
      const updated=(await db.query(`UPDATE counsel_tasks SET status=$1,version=version+1,updated_at=clock_timestamp() WHERE office_id=$2 AND owner_id=$3 AND id=$4 AND version=$5 RETURNING ${fields}`,[status,officeId,a.userId,id,input.version])).rows[0];
      requireCondition(updated,409,'STALE_VERSION','Refresh the board.');
      await db.query('INSERT INTO counsel_task_events(office_id,task_id,actor_id,version,status) VALUES($1,$2,$3,$4,$5)',[officeId,id,a.userId,updated.version,updated.status]);
      return {task:updated};
    });
  }
}
