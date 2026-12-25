import { createHash } from 'node:crypto';
export const now=()=>new Date().toISOString(), hash=x=>createHash('sha256').update(x).digest('hex');
export const services=['Court-day assistance','Consultation','Document review'];
export const categories=['Request issue','Privacy concern','Account issue','Other'];
export class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
export const fail=(n,m)=>{throw new HttpError(n,m)};
export function str(v,name,max=400,min=1){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,`${name} must be ${min}–${max} characters.`);return v.trim()}
export function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail(400,'Use a valid hearing date.');return v}
export function body(req,limit=120000){return new Promise((ok,no)=>{let n=0;let chunks=[];req.on('data',c=>{n+=c.length;if(n<=limit)chunks.push(c)});req.on('end',()=>{if(n>limit)return no(new HttpError(413,'Payload too large.'));try{const v=JSON.parse(Buffer.concat(chunks).toString()||'{}');if(!v||typeof v!=='object'||Array.isArray(v))throw Error();ok(v)}catch{no(new HttpError(400,'Invalid JSON body.'))}});req.on('error',no)})}
