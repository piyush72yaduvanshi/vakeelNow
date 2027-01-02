import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const office='00000000-0000-4000-8000-000000000001';
test('private staging console connects, renders approved documents and clears session',async({page})=>{
 const requested=[];
 await page.route('**/staging/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  const name=path==='/staging/'?'index.html':path.split('/').at(-1);
  if(!['index.html','style.css','app.js','api.js'].includes(name))return r.fulfill({status:404});
  return r.fulfill({body:readFileSync(new URL('../../staging/'+name,import.meta.url)),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html'});
 });
 await page.route('**/v1/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  requested.push(path);expect(r.request().headers().authorization).toBe('Bearer fictional-token');expect(r.request().headers()['x-office-id']).toBe(office);
  const payload=path==='/v1/me'?{mode:'synthetic-staging',role:'client',officeId:office,capabilities:{activity:true,documents:true}}:
   path==='/v1/activity'?{activity:[{kind:'support',event:'resolved',reference_id:'fictional',created_at:'2026-12-31'}]}:
   path==='/v1/documents'?{documents:[{id:office,title:'Fictional guide',version:1}]}:{document:{passage:'Approved fictional passage.'}};
  return r.fulfill({json:payload});
 });
 await page.goto('/staging/');
 await page.getByLabel('Office ID').fill(office);await page.getByLabel('Staging access token').fill('fictional-token');await page.getByRole('button',{name:'Connect',exact:true}).click();
 await expect(page.getByText('support · resolved')).toBeVisible();
 await page.getByRole('button',{name:'Documents',exact:true}).click();
 await expect(page.getByText('Fictional guide')).toBeVisible();
 await page.getByRole('button',{name:'Read approved excerpt'}).click();
 await expect(page.getByText('Approved fictional passage.')).toBeVisible();
 expect(requested).toContain('/v1/documents/'+office);
 await page.getByRole('button',{name:'Disconnect'}).click();
 await expect(page.getByLabel('Staging access token')).toHaveValue('');
 await expect(page.getByText('Approved fictional passage.')).not.toBeVisible();
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
});

test('staging advocate can review matter, move assigned task and suspend access explicitly',async({page})=>{
 const matter='00000000-0000-4000-8000-000000000021',task='00000000-0000-4000-8000-000000000022';
 let state='submitted',taskState='todo',version=1,taskVersion=1,suspended=false;
 const requests=[];
 await page.route('**/staging/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  const name=path==='/staging/'?'index.html':path.split('/').at(-1);
  return r.fulfill({body:readFileSync(new URL('../../staging/'+name,import.meta.url)),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html'});
 });
 await page.route('**/v1/**',async r=>{
  const path=new URL(r.request().url()).pathname,method=r.request().method(),body=method==='POST'?r.request().postDataJSON():null;
  requests.push({path,method,body});
  const row=()=>({id:matter,service:'consultation',status:state,version,advocate_id:state==='submitted'?null:office,summary:'Fictional summary.',scope:'Fictional proposed scope.'});
  let payload;
  if(path==='/v1/me')payload={mode:'synthetic-staging',role:'advocate',userId:office,officeId:office,capabilities:{activity:true,requests:true,workboard:true,suspendAccount:true}};
  else if(path==='/v1/activity')payload={activity:[]};
  else if(path==='/v1/requests')payload={requests:[row()]};
  else if(path==='/v1/requests/'+matter)payload={request:row()};
  else if(path==='/v1/requests/'+matter+'/messages')payload={messages:[]};
  else if(path==='/v1/requests/'+matter+'/transitions'){expect(body).toEqual({status:'proposed',version:1,scope:'Fictional proposed scope.',reviewed:true});state='proposed';version++;payload={request:row()};}
  else if(path==='/v1/tasks')payload={tasks:[{id:task,title:'Fictional task',status:taskState,priority:'normal',version:taskVersion}]};
  else if(path==='/v1/tasks/'+task+'/transitions'){expect(body).toEqual({status:'in_progress',version:1});taskState='in_progress';taskVersion++;payload={};}
  else if(path==='/v1/account/suspend'){expect(body).toEqual({confirm:true,syntheticOnly:true});suspended=true;payload={status:'suspended'};}
  else return r.fulfill({status:404,json:{error:{message:'Not found'}}});
  return r.fulfill({json:payload});
 });
 await page.goto('/staging/');await page.getByLabel('Office ID').fill(office);await page.getByLabel('Staging access token').fill('fictional-token');await page.getByRole('button',{name:'Connect',exact:true}).click();
 await page.getByRole('button',{name:'Matters',exact:true}).click();
 await page.getByRole('button',{name:'Open matter'}).click();
 await page.getByLabel('Fictional proposed scope').fill('Fictional proposed scope.');
 await page.getByLabel('I reviewed suitability and conflicts for this fictional matter').check();
 await page.getByRole('button',{name:'Propose scope'}).click();
 await expect(page.getByText('Messages',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Workboard',exact:true}).click();
 await page.getByRole('button',{name:'Move to in_progress'}).click();
 await expect(page.getByText('in_progress · normal')).toBeVisible();
 await page.getByRole('button',{name:'Account',exact:true}).click();
 expect(suspended).toBe(false);
 await page.getByLabel('I understand and want to suspend this fictional membership').check();
 await page.getByRole('button',{name:'Suspend access',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Connect to staging'})).toBeVisible();
 expect(suspended).toBe(true);
 expect(requests.filter(r=>r.path==='/v1/account/suspend')).toHaveLength(1);
});

test('staging client marks activity read and creates, reads and withdraws fictional text',async({page})=>{
 const matter='00000000-0000-4000-8000-000000000021';
 let read=false,document=null,upload=null;
 await page.route('**/staging/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  const name=path==='/staging/'?'index.html':path.split('/').at(-1);
  return r.fulfill({body:readFileSync(new URL('../../staging/'+name,import.meta.url)),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html'});
 });
 await page.route('**/v1/**',async r=>{
  const path=new URL(r.request().url()).pathname,method=r.request().method(),body=method==='POST'?r.request().postDataJSON():null;
  const docPath='/v1/requests/'+matter+'/documents';
  const uploadPath='/v1/requests/'+matter+'/uploads';
  const row={id:matter,service:'consultation',status:'confirmed',version:3,advocate_id:'fictional-advocate',summary:'Fictional summary.'};
  let payload;
  if(path==='/v1/me')payload={mode:'synthetic-staging',role:'client',userId:office,officeId:office,capabilities:{activity:true,requests:true}};
  else if(path==='/v1/activity')payload={activity:[{kind:'matter',event:'confirmed',reference_id:matter,version:3,created_at:'2027-01-02',read_at:read?'2027-01-02':null}]};
  else if(path==='/v1/activity/read'){expect(body).toEqual({kind:'matter',referenceId:matter,version:3});read=true;payload={read:true};}
  else if(path==='/v1/requests')payload={requests:[row]};
  else if(path==='/v1/requests/'+matter)payload={request:row};
  else if(path==='/v1/requests/'+matter+'/messages')payload={messages:[]};
  else if(path===uploadPath&&method==='POST'){expect(body.syntheticOnly).toBe(true);expect(body.mediaType).toBe('application/pdf');expect(Buffer.from(body.base64,'base64').toString()).toBe('%PDF-1.4 fictional');upload={id:body.id,filename:body.filename,author_id:office,state:'quarantined',byte_size:18};payload={upload};}
  else if(path===uploadPath)payload={uploads:upload?[upload]:[]};
  else if(upload&&path===uploadPath+'/'+upload.id+'/withdraw'){expect(body).toEqual({confirm:true,syntheticOnly:true});upload={...upload,state:'withdrawn'};payload={upload};}
  else if(path===docPath&&method==='POST'){expect(body.syntheticOnly).toBe(true);expect(body.content).toBe('Fictional checklist text.');document={...body,author_id:office,withdrawn_at:null};payload={document};}
  else if(path===docPath)payload={documents:document?[document]:[]};
  else if(document&&path===docPath+'/'+document.id)payload={document};
  else if(document&&path===docPath+'/'+document.id+'/withdraw'){expect(body).toEqual({confirm:true,syntheticOnly:true});document={...document,content:null,withdrawn_at:'2027-01-02'};payload={document};}
  else return r.fulfill({status:404});
  return r.fulfill({json:payload});
 });
 await page.goto('/staging/');await page.getByLabel('Office ID').fill(office);await page.getByLabel('Staging access token').fill('fictional-token');await page.getByRole('button',{name:'Connect',exact:true}).click();
 await page.getByRole('button',{name:'Mark as read'}).click();
 await expect(page.getByText('Read',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Matters',exact:true}).click();await page.getByRole('button',{name:'Open matter'}).click();
 await page.getByLabel('Document title').fill('Fictional checklist');await page.getByLabel('Fictional plain text',{exact:true}).fill('Fictional checklist text.');
 await page.getByRole('button',{name:'Add fictional document'}).click();
 await page.getByRole('button',{name:'Read document',exact:true}).click();
 await expect(page.getByText('Fictional checklist text.',{exact:true})).toBeVisible();
 await page.getByLabel('Withdraw this fictional document and remove its text').check();
 await page.getByRole('button',{name:'Withdraw document',exact:true}).click();
 await expect(page.getByText('Withdrawn · content removed')).toBeVisible();
 await expect(page.getByText('Fictional checklist text.',{exact:true})).not.toBeVisible();
 await page.getByLabel('Fictional sample file').setInputFiles({name:'fictional.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 fictional')});
 await page.getByLabel('I confirm the file contains fictional data only').check();
 await page.getByRole('button',{name:'Quarantine file'}).click();
 await expect(page.getByText('quarantined · 18 bytes')).toBeVisible();
 await page.getByLabel('Withdraw this quarantined file').check();
 await page.getByRole('button',{name:'Withdraw file',exact:true}).click();
 await expect(page.getByText('withdrawn · 18 bytes')).toBeVisible();

});
