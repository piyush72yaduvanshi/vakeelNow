import { randomBytes } from 'node:crypto';
import { hash,fail,str,body } from '../../../utils/demo-http.mjs';
import { checkPassword } from '../../../config/demo-db.mjs';
export async function authRoutes(ctx) {
 const { req,res,p,m,u,one,run,throttle,publicUser,userByID,getToken,json }=ctx;
 const handledJson=(...args)=>{json(...args);return true};
 if(m==='POST'&&p==='/api/auth/login'){
 throttle('login:'+req.socket.remoteAddress,40,60000);const b=await body(req,8000),email=str(b.email,'Email',150).toLowerCase(),password=str(b.password,'Password',128);
 const u=one('SELECT * FROM users WHERE email=?',email);if(!u||!checkPassword(password,u.password_hash))fail(401,'Invalid demo credentials.');
 const token=randomBytes(32).toString('hex');run('DELETE FROM sessions WHERE expires<?',Date.now());run('INSERT INTO sessions VALUES(?,?,?)',hash(token),u.id,Date.now()+8*3600000);
 return handledJson(res,200,{user:publicUser(userByID(u.id)),token},{'Set-Cookie':`vn_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`});
 }
 if(m==='POST'&&p==='/api/auth/logout'){run('DELETE FROM sessions WHERE token_hash=?',hash(getToken(req)));return handledJson(res,200,{ok:true},{'Set-Cookie':'vn_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
 if(m==='GET'&&p==='/api/me')return handledJson(res,200,{user:publicUser(u)});

 return false;
}
