async function openMatter(id){current=(await api('/requests/'+encodeURIComponent(id))).request;page='detail';openedDoc=null;render();window.scrollTo(0,0)}
async function changeStatus(target,extra={}){current=(await api('/requests/'+current.id+'/transition',{method:'POST',body:{status:target,...extra}})).request;render();flash('Request updated.')}
