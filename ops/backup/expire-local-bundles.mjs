import {readdir,lstat,realpath,unlink,rmdir,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
// Only known local encrypted bundles, never remote snapshots, replicas, WAL or disk sanitization.
// Default dry run; explicit apply and a private, dedicated operator-owned directory are required.
export async function expireLocalBundles({directory,days,apply=false,now=Date.now()}){
 if(typeof directory!=='string'||!directory||!directory.startsWith('/'))throw Error('Absolute private backup directory required.');
 const root=resolve(directory),info=await lstat(root);
 if(!info.isDirectory()||info.isSymbolicLink()||await realpath(root)!==root||(info.mode&0o077)!==0||info.uid!==process.getuid()||root==='/')throw Error('Dedicated private canonical backup directory required.');
 if(!Number.isInteger(days)||days<7||days>365)throw Error('Retention must be approved within 7–365 days.');
 const cutoff=now-days*86400000;let eligible=0,removed=0,skipped=0;
 for(const item of await readdir(root,{withFileTypes:true})){
  if(!/^backup-\d{8}T\d{6}Z-[A-Za-z0-9]{8}$/.test(item.name)||!item.isDirectory()){skipped++;continue}
  const path=join(root,item.name),stat=await lstat(path);
  if(stat.uid!==info.uid||(stat.mode&0o077)!==0||stat.mtimeMs>cutoff){skipped++;continue}
  const children=(await readdir(path)).sort();
  if(children.join(',')!=='SHA256SUMS,database.dump.cms'){skipped++;continue}
  const metas=await Promise.all(children.map(name=>lstat(join(path,name))));
  if(metas.some(x=>!x.isFile()||x.isSymbolicLink()||x.nlink!==1||x.uid!==info.uid||x.mtimeMs>cutoff)){skipped++;continue}
  if(metas[0].size!==84||!/^([a-f0-9]{64})  database\.dump\.cms\n$/.test(await readFile(join(path,'SHA256SUMS'),'utf8'))){skipped++;continue}
  eligible++;
  if(apply){await unlink(join(path,'database.dump.cms'));await unlink(join(path,'SHA256SUMS'));await rmdir(path);removed++}
 }
 return {eligible,removed,skipped,scope:'local_encrypted_bundles_only'};
}
if(process.argv[1]&&resolve(process.argv[1])===new URL(import.meta.url).pathname){
 if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_BACKUP_RETENTION!=='true')throw Error('Explicit fictional backup retention approval required.');
 console.log(JSON.stringify(await expireLocalBundles({directory:process.env.BACKUP_DIRECTORY||'',days:Number(process.env.BACKUP_RETENTION_DAYS),apply:process.env.APPLY_BACKUP_EXPIRY==='true'})));
}
