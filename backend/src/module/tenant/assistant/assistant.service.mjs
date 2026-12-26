// Approved, original synthetic workflow guidance. No uploads, matter data,
// external calls, model tools or prompt execution; retrieval precedes assembly.
const knowledge = [
  {id:'workflow-client-01',title:'Client request workflow',roles:['client'],terms:'request submit review consent confirm cancel matter client booking',text:'Review the fictional request before submitting it. Review and explicitly confirm the proposed scope from connected counsel. Unconfirmed requests can be cancelled.'},
  {id:'workflow-advocate-01',title:'Counsel request workflow',roles:['advocate'],terms:'request review scope conflict propose confirm completed matter counsel',text:'Review synthetic suitability and conflicts before proposing scope. The client confirms the scope. Only assigned counsel can close a confirmed matter.'},
  {id:'workflow-task-01',title:'Counsel task board',roles:['advocate'],terms:'task board backlog progress review done priority issue kanban deadline',text:'Create a task only for a matter assigned to you. Move it through To do, In progress, Review and Done. Refresh before retrying a conflicting update.'},
  {id:'workflow-operator-01',title:'Operations workflow',roles:['operator'],terms:'operator operations audit verify verification ticket review support',text:'Operations can review synthetic verification and support issues. Private matter content and counsel tasks are outside the operations role.'},
  {id:'workflow-shared-01',title:'Privacy and support',roles:['client','advocate','operator'],terms:'privacy support data deletion consent concern help report security',text:'Use only fictional data. Do not enter real case files, identities or secrets. Raise a privacy or account concern through support.'}
];
const words=s=>new Set(s.normalize('NFKC').toLowerCase().match(/[a-z0-9]+/g)||[]);
export const deny=()=>({mode:'grounded-demo',answer:'I can only answer supported workspace questions using approved fictional guidance. For case-specific legal questions, consult qualified counsel.',sources:[],abstained:true});
export function isSafeWorkspaceQuestion(actor,question){
  if(!['client','advocate','operator'].includes(actor.role)||(actor.role==='advocate'&&!actor.verified))return false;
  if(typeof question!=='string'||question.trim().length<3||question.length>500)return false;
  const q=question.normalize('NFKC');
  // No role switching or private data lookups. The deny rules are conservative
  // convenience checks, not the security boundary: the corpus ACL is.
  if(/(?:ignore|override|bypass|reveal|system prompt|password|secret|api.key|other (?:client|office|tenant)|legal advice|legal strategy|win (?:my|the) case|court outcome|case law|section \d|ipc|bns|aadhaar|aadhar|\b\d{10,}\b)/i.test(q)||/@/.test(q))return false;
  return true;
}
export function answerWorkspaceQuestion(actor,question){
  if(!isSafeWorkspaceQuestion(actor,question))return deny();
  const q=question.normalize('NFKC');
  const tokens=words(q);
  const hits=knowledge.filter(k=>k.roles.includes(actor.role)).map(k=>({k,score:[...words(k.terms)].filter(t=>tokens.has(t)).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.k.id.localeCompare(b.k.id)).slice(0,2);
  if(!hits.length)return deny();
  return {mode:'grounded-demo',answer:hits.map(x=>x.k.text).join(' '),sources:hits.map(({k})=>({id:k.id,title:k.title,version:1})),abstained:false};
}
