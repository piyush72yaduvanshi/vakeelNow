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
