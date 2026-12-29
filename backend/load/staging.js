// k6 scenario: use only a dedicated, approved, synthetic staging deployment.
import http from 'k6/http';
import { check, sleep } from 'k6';
const base=__ENV.STAGING_BASE_URL,token=__ENV.STAGING_ACCESS_TOKEN,office=__ENV.STAGING_OFFICE_ID;
if(__ENV.ALLOW_STAGING_LOAD!=='true'||!base||!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base)||base!==__ENV.APPROVED_STAGING_ORIGIN||__ENV.CONFIRM_SYNTHETIC_DATASET!=='true'||!token||!office)throw new Error('Explicit synthetic staging target and access credentials are required.');
const rate=Number(__ENV.ITERATIONS_PER_SECOND||10);
if(!Number.isInteger(rate)||rate<1||rate>1000)throw new Error('Use 1–1,000 iterations/s per controlled runner; scale separately after approval.');
export const options={
  scenarios:{list:{executor:'ramping-arrival-rate',startRate:1,timeUnit:'1s',preAllocatedVUs:Math.max(10,Math.ceil(rate*0.5)),maxVUs:Math.max(30,rate*4),stages:[{target:rate,duration:'2m'},{target:rate,duration:'5m'},{target:0,duration:'1m'}]}},
  thresholds:{http_req_failed:['rate<0.01'],http_req_duration:['p(95)<350','p(99)<1000'],checks:['rate>0.99'],dropped_iterations:['count==0']}
};
export default function(){
  const r=http.get(base.replace(/\/$/,'')+'/v1/requests?limit=25',{headers:{Authorization:'Bearer '+token,'X-Office-Id':office},redirects:0,tags:{operation:'list_requests'}});
  check(r,{'expected 200':r=>r.status===200,'bounded page':r=>{try{return r.json().requests.length<=25}catch{return false}}});
}
