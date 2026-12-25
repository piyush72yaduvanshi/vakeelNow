import { createHash } from 'node:crypto';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function requireCondition(condition, status, code, message) {
  if (!condition) throw new ApiError(status, code, message);
}
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const services = new Set(['court_day', 'consultation', 'document_review']);
const text = (value, label, min, max) => {
  requireCondition(typeof value === 'string' && value.trim().length >= min && value.trim().length <= max, 400, 'INVALID_INPUT', label + ' is invalid.');
  return value.trim();
};
export function normalizeRequest(input={}) {
  requireCondition(services.has(input.service), 400, 'INVALID_SERVICE', 'Choose a supported service.');
  requireCondition(input.consent === true && input.syntheticOnly === true, 400, 'CONSENT_REQUIRED', 'Confirm sharing of fictional data only.');
  requireCondition(typeof input.hearingDate==='string' && /^\d{4}-\d{2}-\d{2}$/.test(input.hearingDate) && !Number.isNaN(Date.parse(input.hearingDate)) && new Date(input.hearingDate).toISOString().slice(0,10)===input.hearingDate,400,'INVALID_DATE','Use a valid calendar date.');
  return {service: input.service, court: text(input.court,'Court',1,120), hearingDate: input.hearingDate, summary: text(input.summary,'Fictional case context',10,1200), consent:true, syntheticOnly:true};
}
export function normalizeIdempotencyKey(key) {
  requireCondition(typeof key==='string' && /^[A-Za-z0-9._:-]{8,128}$/.test(key),400,'IDEMPOTENCY_KEY_REQUIRED','A valid Idempotency-Key header is required.');
  return key;
}
export const digestRequest = input => createHash('sha256').update(JSON.stringify(normalizeRequest(input))).digest('hex');
export function canRead(actor, row) {
  if (actor.officeId !== row.office_id) return false;
  return (actor.role === 'client' && actor.userId === row.client_id) ||
    (actor.role === 'advocate' && actor.verified && (!row.advocate_id || row.advocate_id === actor.userId));
}
export function nextState(actor, row, input={}) {
  requireCondition(canRead(actor,row),404,'NOT_FOUND','Request not found.');
  requireCondition(Number.isInteger(input.version) && input.version===row.version,409,'STALE_VERSION','Refresh the request before changing it.');
  let status=input.status, advocateId=row.advocate_id, scope=row.scope;
  if(status==='proposed'){
    requireCondition(actor.role==='advocate'&&actor.verified&&row.status==='submitted'&&input.reviewed===true,409,'INVALID_TRANSITION','Review suitability and conflicts before proposing scope.');
    scope=text(input.scope,'Proposed scope',10,1500);advocateId=actor.userId;
  } else if(status==='declined'){
    requireCondition(actor.role==='advocate'&&actor.verified&&row.status==='submitted',409,'INVALID_TRANSITION','Only new requests may be declined.');
    advocateId=actor.userId;
  } else if(status==='confirmed'){
    requireCondition(actor.role==='client'&&row.status==='proposed'&&input.accepted===true,409,'INVALID_TRANSITION','Client must confirm the proposed scope.');
  } else if(status==='completed'){
    requireCondition(actor.role==='advocate'&&actor.userId===row.advocate_id&&row.status==='confirmed',409,'INVALID_TRANSITION','Assigned counsel must close a confirmed request.');
  } else if(status==='cancelled'){
    requireCondition(actor.role==='client'&&['submitted','proposed'].includes(row.status),409,'INVALID_TRANSITION','Only unconfirmed requests may be cancelled.');
  } else throw new ApiError(400,'INVALID_STATUS','Unsupported request status.');
  return {status,advocateId,scope,version:row.version+1};
}
export function encodeCursor(row) {
  return Buffer.from(JSON.stringify({v:1,t:new Date(row.created_at).toISOString(),id:row.id})).toString('base64url');
}
export function decodeCursor(cursor) {
  if(!cursor)return null;
  try{
    if(typeof cursor!=='string'||cursor.length>256)throw Error();
    const value=JSON.parse(Buffer.from(cursor,'base64url').toString('utf8'));
    if(value.v!==1||typeof value.t!=='string'||new Date(value.t).toISOString()!==value.t||!UUID.test(value.id))throw Error();
    return {time:value.t,id:value.id};
  }catch{throw new ApiError(400,'INVALID_CURSOR','Pagination cursor is invalid.')}
}
export function pageLimit(value) {
  const n=value===undefined?25:Number(value);
  requireCondition(Number.isInteger(n)&&n>=1&&n<=100,400,'INVALID_LIMIT','Limit must be between 1 and 100.');
  return n;
}
