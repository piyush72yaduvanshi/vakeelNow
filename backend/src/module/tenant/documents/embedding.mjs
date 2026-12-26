import {createHash} from 'node:crypto';
export const EMBEDDING_VERSION='vn-hash-v1';
// Deterministic signed feature hashing for fictional English text, not an AI
// semantic embedding. No model, external service, or user-configurable input.
export function featureVector(text){
 const v=Array(128).fill(0);
 for(const token of text.normalize('NFKC').toLowerCase().match(/[a-z0-9]+/g)||[]){
  const hash=createHash('sha256').update(token).digest();
  v[hash[0]%128]+=hash[1]&1?1:-1;
 }
 const norm=Math.hypot(...v);
 return norm?v.map(x=>Number((x/norm).toFixed(8))):null;
}
export const vectorLiteral=v=>JSON.stringify(v);
