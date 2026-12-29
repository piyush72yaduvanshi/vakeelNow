// Dedicated synthetic staging only. One independent runner/shard, orchestrated
// externally; never point this at a public service or real customer records.
import http from 'k6/http';
import {check,sleep} from 'k6';
import {SharedArray} from 'k6/data';
import exec from 'k6/execution';
import encoding from 'k6/encoding';
import {validateShard} from './manifest.mjs';
const base=__ENV.STAGING_BASE_URL;
const target=Number(__ENV.SHARD_VUS||50);
if(__ENV.ALLOW_STAGING_LOAD!=='true'||__ENV.CONFIRM_SYNTHETIC_DATASET!=='true'||!base||!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base)||base!==__ENV.APPROVED_STAGING_ORIGIN)
 throw Error('An explicitly approved, dedicated synthetic staging origin is required.');
if(!Number.isInteger(target)||target<1||target>5000)throw Error('Use up to 5,000 VUs per independently measured runner.');
if(!__ENV.SYNTHETIC_ACCOUNTS_FILE)throw Error('Supply an external per-shard synthetic accounts file; never commit tokens.');
const accounts=new SharedArray('synthetic account manifest',()=>JSON.parse(open(__ENV.SYNTHETIC_ACCOUNTS_FILE)));
const decode=token=>{
 const parts=token.split('.');if(parts.length!==3)throw Error('Malformed token');
 return {header:JSON.parse(encoding.b64decode(parts[0],'rawurl','s')),claims:JSON.parse(encoding.b64decode(parts[1],'rawurl','s'))};
};
validateShard(accounts,target,decode);
export const options={
 scenarios:{workspace:{executor:'ramping-vus',startVUs:0,stages:[{duration:'1m',target},{duration:'8m',target},{duration:'1m',target:0}],gracefulRampDown:'20s'}},
 thresholds:{http_req_failed:['rate<0.01'],http_req_duration:['p(95)<350','p(99)<1000'],checks:['rate>0.99']},
 discardResponseBodies:false
};
export default function(){
 const a=accounts[exec.vu.idInInstance-1];
 if(!a)throw Error('No account assigned to this VU.');
 const headers={Authorization:'Bearer '+a.token,'X-Office-Id':a.officeId,'Content-Type':'application/json'};
 const step=exec.vu.iterationInScenario%10;
 let response;
 if(step===0){
   response=http.post(base+'/v1/assistant/query',JSON.stringify({question:a.role==='advocate'?'task board priority':a.role==='operator'?'operations support':'confirm request',syntheticOnly:true}),{headers,redirects:0,tags:{operation:'assistant'}});
   check(response,{'assistant authorized and sourced':r=>{try{return r.status===200&&r.json().sources.length>0}catch{return false}}});
 }else if(step<=3&&a.role==='advocate'){
   response=http.get(base+'/v1/tasks?limit=25',{headers,redirects:0,tags:{operation:'tasks'}});
   check(response,{'tasks authorized and bounded':r=>{try{return r.status===200&&r.json().tasks.length<=25}catch{return false}}});
 }else{
   response=http.get(base+'/v1/requests?limit=25',{headers,redirects:0,tags:{operation:'requests'}});
   check(response,{'requests authorized and scoped':r=>{try{return r.status===200&&r.json().requests.length<=25&&r.json().requests.every(x=>x.office_id===a.officeId)}catch{return false}}});
 }
 sleep(8+Math.random()*4);
}
