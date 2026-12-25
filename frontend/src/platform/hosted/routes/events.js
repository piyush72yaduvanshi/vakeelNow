app.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||busy)return;busy=true;try{
 switch(b.dataset.action){
 case 'install':if(installPrompt){await installPrompt.prompt();installPrompt=null;}else{showInstall();}break;
 case 'reset':if(confirm('Reset all fictional demo records for this workspace?')){await api('/reset',{method:'POST',body:{confirm:true}});await navigate(me.role==='admin'?'admin':'home');flash('Demo data reset.')}break;
 case 'scroll-login':document.querySelector('#login')?.scrollIntoView({behavior:'smooth'});break;
 case 'public-policy':page='policy';render();break;
 case 'public-home':page='home';render();break;
 case 'quick-login':await login(b.dataset.email,'DemoOnly@123');break;
 case 'nav':if(b.dataset.page==='new'){requestDraft=null;reviewMode=false;}await navigate(b.dataset.page);break;
 case 'edit-request':reviewMode=false;render();document.querySelector('#main-workspace')?.focus();break;
 case 'detail':await openMatter(b.dataset.id);break;
 case 'transition':if(confirm('Apply this demo status change?'))await changeStatus(b.dataset.status);break;
 case 'document':openedDoc=(await api('/requests/'+current.id+'/documents/'+b.dataset.id)).document;render();break;
 case 'verify':if(confirm('Confirm synthetic enrolment evidence review?')){await api('/admin/advocates/'+b.dataset.id+'/verify',{method:'POST',body:{reviewed:true}});await navigate('admin');flash('Demo verification recorded.')}break;
 case 'logout':await api('/auth/logout',{method:'POST',body:{}});sessionStorage.removeItem('vn-demo-role');me=null;page='home';items=[];current=null;requestDraft=null;reviewMode=false;render();flash('Demo role closed.');break;
 }
 }catch(err){flash(err.message,true)}finally{busy=false}});
app.addEventListener('change',e=>{if(e.target.id==='filter'){filter=e.target.value;render()}});
app.addEventListener('submit',async e=>{const f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();if(busy)return;busy=true;const v=Object.fromEntries(new FormData(f));const error=f.querySelector('.formerror');if(error)error.textContent='';try{
 switch(f.dataset.form){
 case 'login':await login(v.email,v.password);break;
 case 'request-review':requestDraft=v;reviewMode=true;render();document.querySelector('#main-workspace')?.focus();break;
 case 'request-confirm':if(!requestDraft||v.consent!=='on')throw Error('Review and acknowledge sharing first.');current=(await api('/requests',{method:'POST',body:{...requestDraft,consent:true}})).request;requestDraft=null;reviewMode=false;page='detail';render();document.querySelector('#main-workspace')?.focus();flash('Request submitted.');break;
 case 'propose':await changeStatus('proposed',{scope:v.scope,reviewed:v.reviewed==='on'});break;
 case 'confirm':await changeStatus('confirmed',{accepted:v.accepted==='on'});break;
 case 'message':current=(await api('/requests/'+current.id+'/messages',{method:'POST',body:{body:v.body}})).request;render();flash('Message sent.');break;
 case 'document':v.synthetic=v.synthetic==='on';current=(await api('/requests/'+current.id+'/documents',{method:'POST',body:v})).request;render();flash('Synthetic document saved.');break;
 case 'ticket':await api('/tickets',{method:'POST',body:v});await navigate('support');flash('Concern submitted.');break;
 case 'resolve':await api('/admin/tickets/'+f.dataset.id+'/resolve',{method:'POST',body:v});await navigate('support');flash('Ticket resolved.');break;
 }
 }catch(err){if(error)error.textContent=err.message;flash(err.message,true)}finally{busy=false}});
(async()=>{try{me=(await api('/me')).user;await navigate(me.role==='admin'?'admin':'home')}catch{me=null;render()}if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})})();
