const app=document.querySelector('#app'),toast=document.querySelector('#toast');
let requestDraft=null,reviewMode=false;
let me=null,page='home',items=[],current=null,overview=null,tickets=[],openedDoc=null,filter='all',busy=false;
