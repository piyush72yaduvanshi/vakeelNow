import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(file){
 const script=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 // Test authored event handlers with a minimal adapter; this is not a browser rendering test.
 const boot=script.lastIndexOf('(async()=>{try{me=(await api(');
 assert.ok(boot>0,'Boot function found');
 const handlers={},calls=[],alert={textContent:''},app={innerHTML:'',addEventListener:(n,f)=>handlers[n]=f};
 const toast={textContent:'',className:''};
 const draft={service:'Court-day assistance',court:'Jhansi District Court',hearing_date:'2027-01-12',summary:'Fictional context with <script> tags.'};
 const sandbox={
  document:{querySelector:s=>s==='#app'?app:s==='#toast'?toast:{focus(){}}},
  window:{addEventListener(){},scrollTo(){}},
  sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
  FormData:class{constructor(f){return Object.entries(f.values)}},
  fetch:async(path,init)=>{calls.push({path,init});return {ok:true,status:201,json:async()=>({request:{id:'VN-TEST',...draft,status:'submitted',scope:'',client_name:'Fictional Client',advocate_name:null,events:[],messages:[],documents:[]}})}},
  setTimeout(){return 1},clearTimeout(){},confirm:()=>true,console
 };
 vm.createContext(sandbox);
 vm.runInContext(script.slice(0,boot),sandbox);
 vm.runInContext("me={id:'demo',name:'Fictional Client',role:'client',office_name:'Fictional Office'};page='new';render()",sandbox);
 const submit=(kind,values)=>handlers.submit({preventDefault(){},target:{closest:()=>({dataset:{form:kind},values,querySelector:()=>alert})}});
 const click=(act)=>handlers.click({target:{closest:()=>({dataset:{action:act}})}});
 return {app,calls,alert,draft,submit,click};
}
for(const file of ['dist/local/app.js','dist/hosted/app.js'])test(file+' review, edit, consent and submit',async()=>{
 const v=fixture(file);
 assert.match(v.app.innerHTML,/Review request/);
 await v.submit('request-review',v.draft);
 assert.equal(v.calls.length,0);
 assert.match(v.app.innerHTML,/Review your request/);
 assert.ok(v.app.innerHTML.includes('&lt;script&gt;'));
 assert.ok(!v.app.innerHTML.includes('<script>'));
 await v.click('edit-request');
 assert.match(v.app.innerHTML,/Review request/);
 assert.ok(v.app.innerHTML.includes('Fictional context'));
 await v.submit('request-review',v.draft);
 await v.submit('request-confirm',{});
 assert.equal(v.calls.length,0);assert.match(v.alert.textContent,/acknowledge/);
 await v.submit('request-confirm',{consent:'on'});
 assert.equal(v.calls.length,1);
 assert.equal(v.calls[0].path,'/api/requests');
 assert.deepEqual(JSON.parse(v.calls[0].init.body),{...v.draft,consent:true});
 assert.match(v.app.innerHTML,/VN-TEST/);
});
