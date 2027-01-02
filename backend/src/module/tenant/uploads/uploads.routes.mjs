import {createHash} from 'node:crypto';
import {requireCondition,UUID,pageLimit,decodeCursor,encodeCursor} from '../requests/requests.domain.mjs';
import {consumeActorBudget} from '../../../middleware/actor-rate-limit.mjs';
const fields='id,matter_id,author_id,filename,media_type,byte_size,state,created_at,expires_at,purged_at,scan_state,approved_at';
const idSchema={type:'string',pattern:UUID.source.replaceAll('a-f','a-fA-F')};
const root='/v1/requests/:id/uploads';
const schema=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
export function validateUpload({filename,mediaType,base64}){
 requireCondition(typeof filename==='string'&&/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,99}$/.test(filename)&&!filename.includes('..'),400,'INVALID_FILE','Use a simple fictional filename.');
 requireCondition(typeof base64==='string'&&base64.length<=87384&&/^[A-Za-z0-9+/]+={0,2}$/.test(base64),400,'INVALID_FILE','Invalid bounded base64 payload.');
 const bytes=Buffer.from(base64,'base64');
 requireCondition(bytes.length>=8&&bytes.length<=65536&&bytes.toString('base64')===base64,400,'INVALID_FILE','Invalid bounded base64 payload.');
 const pdf=mediaType==='application/pdf'&&filename.toLowerCase().endsWith('.pdf')&&bytes.subarray(0,5).equals(Buffer.from('%PDF-'));
 const png=mediaType==='image/png'&&filename.toLowerCase().endsWith('.png')&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 requireCondition(pdf||png,400,'INVALID_FILE','Only fictional PDF or PNG samples with matching signatures are accepted.');
 // Signature checks are not malware detection or full format validation. Bytes remain quarantined.
 return {bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
}
export function registerUploadRoutes(app,repo,authenticate){
 const access=(req,work)=>repo.transaction(req.identity,req.officeId,async(db,actor)=>{
  requireCondition(UUID.test(req.params.id),400,'INVALID_ID','Invalid matter reference.');
  requireCondition(actor.role==='client'||(actor.role==='advocate'&&actor.verified),404,'NOT_FOUND','Matter not found.');
  const matter=(await db.query(`SELECT status FROM assistance_requests WHERE office_id=$1 AND id=$2 AND advocate_id IS NOT NULL
  AND (($3='client' AND client_id=$4) OR ($3='advocate' AND advocate_id=$4)) FOR SHARE`,[actor.officeId,req.params.id,actor.role,actor.userId])).rows[0];
  requireCondition(matter,404,'NOT_FOUND','Matter not found.');
  await consumeActorBudget(db,actor,'uploads',30);
  return work(db,actor,matter);
 });
 app.get(root,{preHandler:authenticate},req=>{
  const limit=pageLimit(req.query.limit),cursor=decodeCursor(req.query.cursor);
  return access(req,async db=>{
   const args=[req.officeId,req.params.id];let where='office_id=$1 AND matter_id=$2';
   if(cursor){args.push(cursor.time,cursor.id);where+=' AND (created_at,id)<($3::timestamptz,$4::uuid)'}
   args.push(limit+1);
   const rows=(await db.query('SELECT '+fields+' FROM matter_uploads WHERE '+where+' ORDER BY created_at DESC,id DESC LIMIT $'+args.length,args)).rows;
   const uploads=rows.slice(0,limit);return {uploads,nextCursor:rows.length>limit?encodeCursor(uploads.at(-1)):null};
  });
 });
 app.get(root+'/:uploadId/download',{preHandler:authenticate},async(req,reply)=>{
  requireCondition(UUID.test(req.params.uploadId),400,'INVALID_ID','Invalid upload reference.');
  const file=await access(req,async db=>{
   const capability=(await db.query("SELECT coalesce(has_function_privilege(current_user,to_regprocedure('public.read_approved_synthetic_upload(uuid,uuid,uuid)'),'EXECUTE'),false) enabled")).rows[0];
   requireCondition(capability.enabled,503,'DOWNLOAD_DISABLED','Fictional download is disabled.');
   const row=(await db.query('SELECT * FROM public.read_approved_synthetic_upload($1,$2,$3)',[req.officeId,req.params.id,req.params.uploadId])).rows[0];
   requireCondition(row,404,'NOT_FOUND','Approved file not available.');return row;
  });
  const filename=/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,99}$/.test(file.filename)&&!file.filename.includes('..')?file.filename:'fictional-download.bin';
  return reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('Content-Disposition','attachment; filename="'+filename+'"').type('application/octet-stream').send(file.payload);
 });
 app.post(root,{bodyLimit:96*1024,preHandler:authenticate,schema:{body:schema({id:idSchema,filename:{type:'string',maxLength:100},mediaType:{enum:['application/pdf','image/png']},base64:{type:'string',maxLength:87384},syntheticOnly:{const:true}},['id','filename','mediaType','base64','syntheticOnly'])}},async(req,reply)=>{
  const x=validateUpload(req.body);
  const result=await access(req,async(db,actor,matter)=>{
   const args=[req.officeId,req.params.id,req.body.id];
   await db.query("SELECT pg_advisory_xact_lock(17285008,hashtext($1::uuid::text||$2::uuid::text))",args.slice(0,2));
   const old=(await db.query('SELECT '+fields+',sha256 FROM matter_uploads WHERE office_id=$1 AND matter_id=$2 AND id=$3',args)).rows[0];
   if(old){requireCondition(old.author_id===actor.userId&&old.filename===req.body.filename&&old.media_type===req.body.mediaType&&old.sha256===x.sha256&&old.state==='quarantined',409,'UPLOAD_CONFLICT','Upload reference already used.');const {sha256:_,...upload}=old;return {upload,replayed:true}}
   requireCondition(['proposed','confirmed'].includes(matter.status),409,'MATTER_CLOSED','Uploads are closed.');
   const count=(await db.query('SELECT count(*)::int n FROM matter_uploads WHERE office_id=$1 AND matter_id=$2',[req.officeId,req.params.id])).rows[0].n;
   requireCondition(count<20,409,'UPLOAD_QUOTA','Fictional matter upload quota reached.');
   const upload=(await db.query('INSERT INTO matter_uploads(office_id,matter_id,id,author_id,filename,media_type,byte_size,sha256,payload) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING '+fields,[...args,actor.userId,req.body.filename,req.body.mediaType,x.bytes.length,x.sha256,x.bytes])).rows[0];
   return {upload,replayed:false};
  });
  return reply.code(result.replayed?200:201).send(result);
 });
 app.post(root+'/:uploadId/withdraw',{preHandler:authenticate,schema:{body:schema({confirm:{const:true},syntheticOnly:{const:true}},['confirm','syntheticOnly'])}},req=>access(req,async(db,actor)=>{
  requireCondition(UUID.test(req.params.uploadId),400,'INVALID_ID','Invalid upload reference.');
  const args=[req.officeId,req.params.id,req.params.uploadId];
  await db.query("SELECT pg_advisory_xact_lock(17285008,hashtext($1::uuid::text||$2::uuid::text))",args.slice(0,2));
  const old=(await db.query('SELECT '+fields+' FROM matter_uploads WHERE office_id=$1 AND matter_id=$2 AND id=$3',args)).rows[0];
  requireCondition(old&&old.author_id===actor.userId,404,'NOT_FOUND','Upload not found.');
  if(old.state!=='quarantined')return {upload:old,replayed:true};
  const upload=(await db.query("UPDATE matter_uploads SET payload=NULL,state='withdrawn',purged_at=clock_timestamp() WHERE office_id=$1 AND matter_id=$2 AND id=$3 AND state='quarantined' RETURNING "+fields,args)).rows[0];
  requireCondition(upload,409,'UPLOAD_CONFLICT','Refresh upload.');return {upload,replayed:false};
 }));
}
