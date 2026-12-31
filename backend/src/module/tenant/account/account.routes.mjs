import {ApiError,requireCondition} from '../requests/requests.domain.mjs';
// The definer has one narrow function; the API login never receives membership UPDATE privileges.
export function registerAccountRoutes(app,pool,authenticate,{maxWaiting=64}={}){
 app.post('/v1/account/suspend',{preHandler:authenticate,schema:{body:{type:'object',additionalProperties:false,required:['confirm','syntheticOnly'],properties:{confirm:{const:true},syntheticOnly:{const:true}}}}},async req=>{
  requireCondition((pool.waitingCount||0)<maxWaiting,503,'SERVER_BUSY','Try again later.');
  let db;
  try{db=await pool.connect()}catch{throw new ApiError(503,'SERVER_BUSY','Try again later.')}
  try{
   await db.query('BEGIN');
   await db.query("SET LOCAL statement_timeout = '5s'");
   await db.query("SET LOCAL lock_timeout = '2s'");
   const {rows}=await db.query('SELECT public.suspend_own_membership($1,$2,$3) AS result',[req.identity.issuer,req.identity.subject,req.officeId]);
   const result=rows[0]?.result;
   requireCondition(result!=='denied',403,'ROLE_DENIED','Membership suspension is unavailable.');
   requireCondition(result!=='open_matters',409,'OPEN_MATTERS','Close open matters and unfinished tasks before suspending access.');
   requireCondition(['suspended','already_suspended'].includes(result),503,'RETRY_LATER','Try again later.');
   await db.query('COMMIT');
   return {status:'suspended',replayed:result==='already_suspended'};
  }catch(e){
   try{await db.query('ROLLBACK')}catch{db.release(true);db=null}
   if(['55P03','57014','40001','40P01'].includes(e.code))throw new ApiError(503,'RETRY_LATER','Try again later.');
   throw e;
  }finally{db?.release()}
 });
}
