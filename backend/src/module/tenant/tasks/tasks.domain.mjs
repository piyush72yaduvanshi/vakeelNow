import {requireCondition,UUID} from '../requests/requests.domain.mjs';
export const taskStatuses=['todo','in_progress','review','done'];
export const taskPriorities=['low','normal','high','urgent'];
export function requireCounsel(actor){requireCondition(actor.role==='advocate'&&actor.verified,403,'ROLE_DENIED','Verified assigned counsel only.')}
export function normalizeTask(input,matterIdPattern=UUID){
  requireCondition(typeof input.id==='string'&&UUID.test(input.id),400,'INVALID_ID','Task reference is invalid.');
  requireCondition(typeof input.matterId==='string'&&matterIdPattern.test(input.matterId),400,'INVALID_ID','Matter reference is invalid.');
  requireCondition(typeof input.title==='string'&&input.title.trim().length>=3&&input.title.trim().length<=120,400,'INVALID_TASK','Title must be 3–120 characters.');
  requireCondition(taskPriorities.includes(input.priority),400,'INVALID_PRIORITY','Choose a supported priority.');
  requireCondition(input.syntheticOnly===true,400,'SYNTHETIC_ONLY','Confirm fictional data only.');
  const dueDate=input.dueDate??null;
  requireCondition(dueDate===null||(typeof dueDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(dueDate)&&!Number.isNaN(Date.parse(dueDate))&&new Date(dueDate).toISOString().slice(0,10)===dueDate),400,'INVALID_DATE','Use a valid due date.');
  return {id:matterIdPattern===UUID?input.id.toLowerCase():input.id,matterId:matterIdPattern===UUID?input.matterId.toLowerCase():input.matterId,title:input.title.trim(),priority:input.priority,dueDate,syntheticOnly:true};
}
export function nextTaskStatus(row,input){
  requireCondition(Number.isInteger(input.version)&&input.version===row.version,409,'STALE_VERSION','Refresh the board before changing this task.');
  const allowed={todo:['in_progress'],in_progress:['todo','review'],review:['in_progress','done'],done:['review']};
  requireCondition(allowed[row.status]?.includes(input.status),409,'INVALID_TRANSITION','Use a valid next task status.');
  return input.status;
}
