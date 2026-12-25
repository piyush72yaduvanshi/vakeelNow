const app=document.querySelector('#app'),toast=document.querySelector('#toast');
let requestDraft=null,reviewMode=false;
let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
function showInstall(){const d=document.createElement('dialog');d.className='install-dialog';d.innerHTML='<h2>Install VakeelNow</h2><p><b>Android:</b> open in Chrome and use the menu, then Install app or Add to Home screen.</p><p><b>iPhone:</b> open in Safari, tap Share, then Add to Home Screen.</p><p class="muted small">This is a progressive web app, not a native APK or IPA. Keep your ChatGPT sign-in for private access.</p><button class="btn" type="button">Done</button>';document.body.appendChild(d);d.querySelector('button').onclick=()=>{d.close();d.remove()};d.showModal();}

let me=null,page='home',items=[],current=null,overview=null,tickets=[],openedDoc=null,filter='all',busy=false;
