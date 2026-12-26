import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from '../../../frontend/scripts/build.mjs';
build('hosted');
const root=resolve(import.meta.dirname,'..');
const assets={};for(const [path,file,type] of [['/','index.html','text/html'],['/styles.css','styles.css','text/css'],['/app.js','app.js','text/javascript'],['/manifest.webmanifest','manifest.webmanifest','application/manifest+json'],['/sw.js','sw.js','text/javascript'],['/icon.png','icon.png','image/png'],['/icon-192.png','icon-192.png','image/png']]){const bin=type==='image/png';assets[path]={type,bin,data:readFileSync(resolve(root,'../../frontend/dist/hosted',file),bin?'base64':'utf8')}}
rmSync(resolve(root,'dist'),{recursive:true,force:true});mkdirSync(resolve(root,'dist/server'),{recursive:true});mkdirSync(resolve(root,'dist/.openai'),{recursive:true});
const workerFiles=['config/roles.js','utils/http.js','repository/state.js','module/requests/domain.js','module/requests/routes.js','module/support/routes.js','module/admin/routes.js','module/workspace/routes.js','logic.js'];
const sharedAssistant=readFileSync(resolve(root,'../../backend/src/module/tenant/assistant/assistant.service.mjs'),'utf8').replaceAll('export ','');
const logic=sharedAssistant+'\n'+workerFiles.map(f=>readFileSync(resolve(root,'worker',f),'utf8')).join('\n').replace('export async function api','async function api');
const code=logic+'\nconst STATIC_ASSETS='+JSON.stringify(assets)+';\n'+`
export default {async fetch(request,env){
 const url=new URL(request.url);if(url.pathname.startsWith('/api/'))return api(request,env);
 const asset=STATIC_ASSETS[url.pathname==='/index.html'?'/':url.pathname];
 if(!asset||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404});
 const payload=asset.bin?Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0)):asset.data;
 return new Response(request.method==='HEAD'?null:payload,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; base-uri 'self'; object-src 'none'"}});
}};
`;
writeFileSync(resolve(root,'dist/server/index.js'),code);
copyFileSync(resolve(root,'.openai/hosting.json'),resolve(root,'dist/.openai/hosting.json'));
console.log('Worker build complete');
