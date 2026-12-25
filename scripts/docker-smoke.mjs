// Local test only: must point at the freshly created, isolated demo container.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
const response=await fetch(base+'/api/health');assert.equal(response.status,200);
assert.equal((await response.json()).mode,'private-demo');
const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'client@vakeelnow.demo',password:'DemoOnly@123'})});
assert.equal(login.status,200);const {token}=await login.json();
const auth={Authorization:'Bearer '+token,'Content-Type':'application/json'};
const list=await fetch(base+'/api/requests',{headers:auth});assert.equal(list.status,200);
const rows=(await list.json()).requests;
if(process.argv.includes('--verify-persisted')){
 assert.ok(rows.some(x=>x.summary==='Fictional container restart test.'));
}else {
 const create=await fetch(base+'/api/requests',{method:'POST',headers:auth,body:JSON.stringify({service:'Consultation',court:'Fictional court',hearing_date:'2027-01-12',summary:'Fictional container restart test.',consent:true})});
 assert.equal(create.status,201);
}
const assets=await Promise.all(['/','/app.js','/styles.css'].map(p=>fetch(base+p)));
assert.ok(assets.every(r=>r.ok));
console.log('Docker HTTP smoke passed',process.argv.includes('--verify-persisted')?'persistence':'create');
