/** Private synthetic demo. Platform identity is the security boundary. */
export async function api(req,env){
 try{
 const url=new URL(req.url),p=url.pathname,m=req.method;
 if(p==='/api/health'&&m==='GET')return json(200,{status:'ok',mode:'private-live-demo',database:'D1',live_services:false});
 const owner=req.headers.get('oai-authenticated-user-id');assert(owner,401,'Sign in to the private ChatGPT Site first.');
 if(!['GET','HEAD'].includes(m)&&req.headers.get('origin'))assert(req.headers.get('origin')===url.origin,403,'Cross-origin request rejected.');
 const {state:s,revision}=await stateFor(env,owner);const save=()=>commit(env,owner,revision,s);
 if(p==='/api/auth/login'&&m==='POST'){const b=await body(req);const key=Object.keys(roles).find(k=>roles[k].email===b.email);assert(key,400,'Choose a demo role.');return json(200,{role:key,user:user(key,s)})}
 const key=req.headers.get('x-demo-role');const u=user(key,s);assert(u,401,'Choose a demo role.');
 if(p==='/api/auth/logout'&&m==='POST')return json(200,{ok:true});
 if(p==='/api/me'&&m==='GET')return json(200,{user:u});
 if(p==='/api/reset'&&m==='POST'){const b=await body(req);assert(b.confirm===true,400,'Confirm fictional reset.');await commit(env,owner,revision,seed());return json(200,{ok:true})}
 const context={req,p,m,u,s,save};
 for(const routes of [requestsRoutes,supportRoutes,adminRoutes,workspaceRoutes]){const response=await routes(context);if(response)return response}
 return json(404,{error:'Endpoint not found.'})
 }catch(e){if(!(e instanceof HttpErr))console.error('Demo API error',e.message);return json(e.status||500,{error:e.status?e.message:'Unexpected demo server error.'})}
}
