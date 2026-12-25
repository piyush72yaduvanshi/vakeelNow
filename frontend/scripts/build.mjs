import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const paths=['@/context/state.js','utils/format.js','components/ui.js','api/http.js','@/api/client.js','@/pages/auth/landing.js','@/components/shell.js','components/matter-list.js','pages/tenant/home.js','pages/tenant/workboard.js','pages/customer/new-request.js','pages/tenant/matter.js','pages/shared/support.js','pages/admin/operations.js','@/pages/shared/account.js','routes/workspace.js','@/api/login.js','routes/matters.js','@/routes/events.js'];
export function build(mode){
 if(!['local','hosted'].includes(mode))throw Error('Unknown frontend mode');
 const dist=resolve(root,'dist',mode);rmSync(dist,{recursive:true,force:true});mkdirSync(dist,{recursive:true});
 for(const layer of ['shared',mode]){const from=resolve(root,'public',layer);if(existsSync(from))cpSync(from,dist,{recursive:true});}
 const code=paths.map(path=>{const file=path.replace('@','platform/'+mode);return '// '+file+'\n'+readFileSync(resolve(root,'src',file),'utf8')}).join('\n');
 writeFileSync(resolve(dist,'app.js'),code);
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)for(const mode of process.argv[2]?[process.argv[2]]:['local','hosted'])build(mode);
