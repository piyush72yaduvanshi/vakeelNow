const taskLabels={todo:'To do',in_progress:'In progress',review:'Review',done:'Done'};
const nextTasks={todo:['in_progress'],in_progress:['todo','review'],review:['in_progress','done'],done:['review']};
let boardData={tasks:[],matters:[]},assistantHistory=[];
function workboard(){
 const data=boardData;
 return heading('Matter workboard','Track fictional internal tasks for matters assigned to you.')+
 '<div class="between sectionhead"><h2>Task overview</h2>'+btn('Refresh board','refresh-board','secondary')+'</div><div class="board-summary">'+Object.entries(taskLabels).map(([k,label])=>'<div class="stat"><small>'+label+'</small><b>'+data.tasks.filter(t=>t.status===k).length+'</b></div>').join('')+'</div>'+
 '<section class="panel board-create"><h2>Create task</h2>'+(data.matters.length?'<form data-form="task-create" class="board-form">'+
 lbl('Task title','<input name="title" required minlength="3" maxlength="120" placeholder="Prepare fictional checklist">')+
 lbl('Assigned matter','<select name="matterId" required>'+data.matters.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.id+' · '+m.service)+'</option>').join('')+'</select>')+
 lbl('Priority','<select name="priority"><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select>')+
 lbl('Due date','<input name="dueDate" type="date">')+
 '<label class="check"><input name="synthetic" type="checkbox" required> Fictional data only</label><button class="btn" type="submit">Create task</button><p class="formerror" role="alert"></p></form>':'<p class="muted">Propose a scope on a synthetic matter first, then create its internal tasks.</p>')+'</section>'+
 (data.truncated?notice('Showing the latest 100 tasks.'): '')+
 '<div class="task-board">'+Object.entries(taskLabels).map(([k,label])=>'<section class="task-lane"><h2>'+label+' <span>'+data.tasks.filter(t=>t.status===k).length+'</span></h2>'+data.tasks.filter(t=>t.status===k).map(t=>'<article class="task-card"><div class="between"><small>'+esc(t.matter_id)+'</small><span class="task-priority '+esc(t.priority)+'">'+esc(t.priority)+'</span></div><h3>'+esc(t.title)+'</h3><p class="small muted">'+(t.due_date?'Due '+esc(t.due_date):'No due date')+'</p><div class="task-actions">'+nextTasks[k].map(n=>btn(taskLabels[n],'task-move','secondary','data-id="'+esc(t.id)+'" data-version="'+esc(t.version)+'" data-status="'+n+'"')).join('')+'</div></article>').join('')+(data.tasks.some(t=>t.status===k)?'':'<p class="muted small">No tasks</p>')+'</section>').join('')+'</div>';
}
function assistant(){
 const history=assistantHistory;
 return heading('Workspace assistant','Find guidance from approved fictional workflow notes.')+
 '<section class="panel assistant-panel"><h2>Ask about your workspace</h2><p class="muted">Role-scoped, read-only help. No case advice, real records or private document retrieval.</p><form data-form="ask-assistant">'+lbl('Question','<textarea name="question" required minlength="3" maxlength="500" placeholder="How do I '+(me.role==='advocate'?'move a task':me.role==='admin'?'review support issues':'confirm a request')+'?"></textarea>')+'<label class="check"><input type="checkbox" name="synthetic" required> No real personal or case information</label><button class="btn" type="submit">Ask assistant</button><p class="formerror" role="alert"></p></form>'+
 (history.length?'<div class="assistant-thread" aria-live="polite">'+history.map(({question,reply})=>'<div class="assistant-question"><b>You</b><p>'+esc(question)+'</p></div><div class="assistant-answer"><h3>Workspace guidance</h3><p>'+esc(reply.answer)+'</p>'+(reply.sources.length?'<h4>Approved sources</h4><ul>'+reply.sources.map(s=>'<li>'+esc(s.title)+' · v'+esc(s.version)+'</li>').join('')+'</ul>':'')+'</div>').join('')+'</div>':'')+'</section>';
}
