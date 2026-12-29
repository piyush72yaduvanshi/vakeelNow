// No network calls. Validates full shard manifest before separately authorized runs.
import {readFileSync} from 'node:fs';
import {decodeJwt,decodeProtectedHeader} from 'jose';
import {validateShard} from '../load/manifest.mjs';
try{
 if(process.env.CONFIRM_SYNTHETIC_DATASET!=='true')throw Error('Synthetic dataset flag required.');
 const [expected,...files]=process.argv.slice(2);const target=Number(expected);
 if(!Number.isInteger(target)||target<1||target>100000||!files.length||files.length>100)throw Error('Invalid target/shard count.');
 const seen=new Set();let count=0;
 for(const file of files){
  const entries=JSON.parse(readFileSync(file,'utf8'));
  count+=validateShard(entries,entries.length,token=>({claims:decodeJwt(token),header:decodeProtectedHeader(token)}),seen);
 }
 if(count!==target)throw Error('Shard total mismatch.');
 console.log(JSON.stringify({syntheticOnly:true,plannedSessions:count,shards:files.length,uniqueIdentities:seen.size,networkRequests:0}));
}catch(e){
 // Never print file contents, paths, tokens or claims.
 console.error('Load plan validation failed; check shard sizes, uniqueness, token age and flags.');process.exitCode=1;
}
