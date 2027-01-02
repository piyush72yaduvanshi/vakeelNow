import {StagingApi} from './api.js';
const $=id=>document.getElementById(id);
let api,user,active='activity',generation=0;
const view=$('view');
function el(tag,value,cls){const node=document.createElement(tag);if(value!==undefined)node.textContent=String(value);if(cls)node.className=cls;return node}
function status(t=''){$('status').textContent=t}
function button(label,action){const b=el('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;status();try{await action()}catch(e){status(e.message||'Request failed.')}finally{b.disabled=false}};return b}
function card(title,details){const d=el('article',undefined,'item');d.append(el('h3',title),el('p',details,'muted'));return d}
function form(fields,submit,action){const f=el('form');const inputs={};const attemptId=crypto.randomUUID();for(const [name,label,opts] of fields){const l=el('label',label);const input=Array.isArray(opts)?el('select'):el(['textarea','documentText'].includes(opts)?'textarea':'input');if(Array.isArray(opts))for(const val of opts){const o=el('option',val);o.value=val;input.append(o)}else if(opts==='date'||opts==='checkbox')input.type=opts;input.required=true;input.maxLength=opts==='documentText'?8192:opts==='textarea'?600:120;l.append(input);f.append(l);inputs[name]=input}const b=el('button',submit);f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;status();try{await action(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value])),attemptId)}catch(e){status(e.message||'Request failed.')}finally{b.disabled=false}};return f}
function disconnect(){generation++;api?.disconnect();api=null;user=null;view.replaceChildren();$('workspace').hidden=true;$('connect').hidden=false;$('logout').hidden=true;$('token').value='';status()}
$('logout').onclick=disconnect;
$('session').onsubmit=async e=>{e.preventDefault();status();const n=++generation;let candidate;try{candidate=new StagingApi({token:$('token').value,office:$('office').value});$('token').value='';const identity=await candidate.call('/v1/me');if(n!==generation){candidate.disconnect();return}if(identity.mode!=='synthetic-staging')throw Error('Only synthetic staging is supported.');api=candidate;user=identity;$('identity').textContent=identity.role+' · '+identity.officeId;$('connect').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;active='activity';tabs();await render()}catch(e){candidate?.disconnect();if(n===generation)status(e.message)}};
function tabs(){const caps=user.capabilities;const items=[['activity','Activity'],['requests','Matters'],['workboard','Workboard'],['documents','Documents'],['assistant','Assistant'],['support','Support'],['suspendAccount','Account']].filter(([k])=>caps[k]);$('tabs').replaceChildren(...items.map(([k,label])=>{const b=button(label,async()=>{active=k;tabs();await render()});if(k===active)b.setAttribute('aria-current','page');return b}))}
$('refresh').onclick=()=>render().catch(e=>status(e.message));
async function render(){const client=api,tab=active,n=++generation;view.replaceChildren(el('p','Loading…'));let content=el('div');try{
 if(tab==='activity'){const r=await client.call('/v1/activity');content.append(el('h2','Recent activity'));for(const a of r.activity){const c=card(a.kind+' · '+a.event,a.reference_id+' · '+a.created_at);c.append(el('p',a.read_at?'Read':'Unread','muted'));if(!a.read_at)c.append(button('Mark as read',async()=>{await client.call('/v1/activity/read',{method:'POST',body:{kind:a.kind,referenceId:a.reference_id,version:a.version}});await render()}));content.append(c)}if(!r.activity.length)content.append(el('p','No activity yet.'))}
 if(tab==='requests'){const r=await client.call('/v1/requests');content.append(el('h2','Matters'));if(user.capabilities.createRequest)content.append(form([['service','Service',['court_day','consultation','document_review']],['court','Fictional court'],['hearingDate','Date','date'],['summary','Fictional summary','textarea'],['consent','I confirm this is fictional data and consent to sharing it','checkbox']],'Create fictional matter',async (data,key)=>{await client.call('/v1/requests',{method:'POST',key,body:{...data,syntheticOnly:true}});await render()}));for(const item of r.requests){const d=card(item.service,item.status+' · '+item.id);d.append(button(user.role==='operator'?'Audit metadata':'Open matter',async()=>openMatter(client,item.id)));content.append(d)}}
 if(tab==='workboard'){const r=await client.call('/v1/tasks');content.append(el('h2','Counsel workboard'));
 const matters=(await client.call('/v1/requests?limit=100')).requests.filter(m=>m.advocate_id===user.userId);
 if(matters.length)content.append(form([['matterId','Assigned fictional matter',matters.map(m=>m.id)],['title','Task title'],['priority','Priority',['low','normal','high','urgent']]],'Create task',async(data,id)=>{await client.call('/v1/tasks',{method:'POST',body:{...data,id,dueDate:null,syntheticOnly:true}});await render()}));
 const moves={todo:['in_progress'],in_progress:['todo','review'],review:['in_progress','done'],done:['review']};
 for(const t of r.tasks){const c=card(t.title,t.status+' · '+t.priority);for(const next of moves[t.status]||[])c.append(button('Move to '+next,async()=>{await client.call('/v1/tasks/'+t.id+'/transitions',{method:'POST',body:{status:next,version:t.version}});await render()}));content.append(c)}}
 if(tab==='documents'){const r=await client.call('/v1/documents');content.append(el('h2','Approved documents'));for(const d of r.documents){const c=card(d.title,'Version '+d.version);c.append(button('Read approved excerpt',async()=>{const v=await client.call('/v1/documents/'+d.id);c.append(el('p',v.document.passage))}));content.append(c)}}
 if(tab==='assistant'){content.append(el('h2','Workspace assistant'),form([['scope','Source',['workspace','documents']],['question','Fictional workspace question','textarea']],'Ask',async data=>{const r=await client.call('/v1/assistant/query',{method:'POST',body:{...data,syntheticOnly:true}});answer.replaceChildren(el('p',r.answer),...r.sources.map(s=>el('p',s.title,'muted')))}));const answer=el('div');content.append(answer)}
 if(tab==='support'){const r=await client.call('/v1/support/tickets');content.append(el('h2','Support'));if(!user.capabilities.resolveSupport)content.append(form([['category','Category',['account','privacy','technical','accessibility','feedback']],['body','Fictional concern','textarea']],'Create ticket',async (data,id)=>{await client.call('/v1/support/tickets',{method:'POST',body:{...data,id,syntheticOnly:true}});await render()}));for(const t of r.tickets){const c=card(t.category+' · '+t.status,t.body);if(t.response)c.append(el('p',t.response));if(t.status==='open'&&user.capabilities.resolveSupport)c.append(form([['response','Fictional resolution','textarea']],'Resolve',async data=>{await client.call('/v1/support/tickets/'+t.id+'/resolve',{method:'POST',body:{...data,syntheticOnly:true}});await render()}));content.append(c)}}
 if(tab==='suspendAccount'){content.append(el('h2','Suspend office access'),el('p','Suspension ends this fictional membership session. It does not erase data, revoke the identity provider account, or automatically restore access. Resolve open matters and tasks first.'),form([['confirm','I understand and want to suspend this fictional membership','checkbox']],'Suspend access',async data=>{await client.call('/v1/account/suspend',{method:'POST',body:{...data,syntheticOnly:true}});disconnect();status('Office membership suspended. An authorized operator must review restoration.')}))}
 if(n===generation&&client===api)view.replaceChildren(content);
 }catch(e){if(n===generation&&client===api){view.replaceChildren(el('p','Unable to load this section.'));status(e.message)}}}
async function openMatter(client,id){const n=++generation;const content=el('div');content.append(button('Back to matters',render));if(user.role==='operator'){const r=await client.call('/v1/admin/requests/'+id+'/audit');content.append(el('h2','Audit metadata'));for(const e of r.events)content.append(card(e.kind,e.created_at));}else{const {request:r}=await client.call('/v1/requests/'+id);content.append(el('h2',r.service),el('p',r.status),el('p',r.summary));
 const transition=async (status,extra={})=>{await client.call('/v1/requests/'+id+'/transitions',{method:'POST',body:{status,version:r.version,...extra}});await openMatter(client,id)};
 if(user.role==='advocate'&&r.status==='submitted'){
  content.append(form([['scope','Fictional proposed scope','textarea'],['reviewed','I reviewed suitability and conflicts for this fictional matter','checkbox']],'Propose scope',data=>transition('proposed',data)),button('Decline fictional matter',()=>transition('declined')));
 }
 if(user.role==='client'&&r.status==='proposed'){content.append(el('p',r.scope),form([['accepted','I accept the fictional proposed scope','checkbox']],'Confirm scope',data=>transition('confirmed',data)))}
 if(user.role==='client'&&['submitted','proposed'].includes(r.status))content.append(button('Cancel matter',()=>transition('cancelled')));
 if(user.role==='advocate'&&r.status==='confirmed'&&r.advocate_id===user.userId)content.append(button('Complete matter',()=>transition('completed')));
 if(r.advocate_id){try{const m=await client.call('/v1/requests/'+id+'/messages');content.append(el('h3','Messages'));for(const row of m.messages)content.append(card(row.body,row.created_at));if(['proposed','confirmed'].includes(r.status))content.append(form([['body','Fictional message','textarea']],'Send',async (data,messageId)=>{await client.call('/v1/requests/'+id+'/messages',{method:'POST',body:{...data,id:messageId,syntheticOnly:true}});await openMatter(client,id)}))}catch(e){content.append(el('p',e.message))}
 const path='/v1/requests/'+id+'/documents';
 try{
  const d=await client.call(path);content.append(el('h3','Fictional matter documents'));
  if(['proposed','confirmed'].includes(r.status))content.append(form([['title','Document title'],['content','Fictional plain text','documentText']],'Add fictional document',async(data,docId)=>{await client.call(path,{method:'POST',body:{...data,id:docId,syntheticOnly:true}});await openMatter(client,id)}));
  for(const doc of d.documents){const c=card(doc.title,doc.withdrawn_at?'Withdrawn · content removed':'Fictional text');
   if(!doc.withdrawn_at){c.append(button('Read document',async()=>{const v=await client.call(path+'/'+doc.id);c.append(el('p',v.document.content))}));
    if(doc.author_id===user.userId)c.append(form([['confirm','Withdraw this fictional document and remove its text','checkbox']],'Withdraw document',async data=>{await client.call(path+'/'+doc.id+'/withdraw',{method:'POST',body:{...data,syntheticOnly:true}});await openMatter(client,id)}));
   }content.append(c);
  }
 }catch(e){content.append(el('p',e.message))}
 const uploadPath='/v1/requests/'+id+'/uploads';
 try{
  const data=await client.call(uploadPath);content.append(el('h3','Quarantined fictional files'),el('p','PDF or PNG samples up to 64 KiB. Never use real legal files. Files remain quarantined; no download, rendering or AI access.','muted'));
  if(['proposed','confirmed'].includes(r.status)){
   const f=el('form'),label=el('label','Fictional sample file'),input=el('input'),consentLabel=el('label','I confirm the file contains fictional data only'),consent=el('input');
   input.type='file';input.accept='.pdf,.png';input.required=true;label.append(input);consent.type='checkbox';consent.required=true;consentLabel.append(consent);
   const submit=el('button','Quarantine file'),uploadId=crypto.randomUUID();
   f.append(label,consentLabel,submit);
   f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;status();try{
    const file=input.files[0];if(!file||file.size>65536)throw Error('Choose a fictional sample up to 64 KiB.');
    const lower=file.name.toLowerCase(),mediaType=lower.endsWith('.pdf')?'application/pdf':lower.endsWith('.png')?'image/png':null;
    if(!mediaType)throw Error('Choose a PDF or PNG sample.');
    const base64=btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())));
    await client.call(uploadPath,{method:'POST',body:{id:uploadId,filename:file.name,mediaType,base64,syntheticOnly:true}});await openMatter(client,id);
   }catch(e){status(e.message)}finally{submit.disabled=false}};
   content.append(f);
  }
  for(const u of data.uploads){const c=card(u.filename,u.state+' · '+u.byte_size+' bytes');
   if(u.state==='quarantined'&&u.author_id===user.userId)c.append(form([['confirm','Withdraw this quarantined file','checkbox']],'Withdraw file',async(data)=>{await client.call(uploadPath+'/'+u.id+'/withdraw',{method:'POST',body:{...data,syntheticOnly:true}});await openMatter(client,id)}));
   content.append(c);
  }
 }catch(e){content.append(el('p',e.message))}
 }}
 if(n===generation&&client===api)view.replaceChildren(content);
}
