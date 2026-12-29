import {readFileSync} from 'node:fs';
// Never log secret content or secret file paths. File and env are mutually exclusive.
export function readSecret(name,env=process.env){
 const direct=env[name],path=env[name+'_FILE'];
 if(direct&&path)throw Error('Ambiguous secret configuration: '+name);
 if(path){
  try{const value=readFileSync(path,'utf8').trim();if(!value||value.length>16384)throw Error();return value}
  catch{throw Error('Cannot read configured secret: '+name)}
 }
 return direct||null;
}
export function requireSecret(name,env=process.env){
 const value=readSecret(name,env);if(!value)throw Error('Missing secret: '+name);return value;
}
