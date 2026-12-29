import test from 'node:test';
import assert from 'node:assert/strict';
import {validateShard} from '../../load/manifest.mjs';
const now=1000000,officeId='00000000-0000-4000-8000-000000000001';
const entry=subject=>({token:subject,subject,officeId,role:'client'});
const decode=subject=>({header:{alg:'RS256',typ:'at+jwt'},claims:{sub:subject,iss:'https://synthetic.invalid',iat:now,exp:now+900}});
test('load manifests require distinct synthetic identities and enough token lifetime across shards',()=>{
 const seen=new Set();
 assert.equal(validateShard([entry('one'),entry('two')],2,decode,seen,now),2);
 assert.throws(()=>validateShard([entry('one')],1,decode,seen,now),/Duplicate/);
 assert.throws(()=>validateShard([entry('three')],2,decode,seen,now),/exactly/);
 assert.throws(()=>validateShard([entry('three')],1,s=>({...decode(s),claims:{...decode(s).claims,iat:now-400}}),seen,now),/validity window/);
});
