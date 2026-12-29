// Opt-in, fixed fictional inputs only. This can incur two external API calls.
import {requireSecret} from '../src/config/secrets.mjs';
import {createSemanticProvider} from '../src/module/tenant/assistant/semantic-provider.mjs';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_EXTERNAL_SYNTHETIC_PROCESSING!=='true'||process.env.APPROVE_PROVIDER_SMOKE_COST!=='true'){
 console.error('Explicit synthetic processing and provider smoke cost approval, and a provider key, are required.');
 process.exitCode=1;
}else{
 try{
  const provider=createSemanticProvider({apiKey:requireSecret('OPENAI_API_KEY'),model:process.env.OPENAI_CHAT_MODEL||'gpt-4.1-mini'});
  const embedding=await provider.embed('Fictional workspace task checklist');
  const ids=await provider.select('Which fictional excerpt explains the task checklist?',[
   {passage:'Synthetic workspace: a task checklist tracks assigned tasks.'},
   {passage:'Synthetic workspace: the sample weather chart shows rain.'}
  ]);
  if(ids.length!==1||ids[0]!==0)throw Error('Unexpected selection');
  console.log(JSON.stringify({embeddingDimensions:embedding.length,expectedSelection:true,syntheticOnly:true}));
 }catch{console.error('Provider smoke did not pass. No provider response or credential logged.');process.exitCode=1}
}
