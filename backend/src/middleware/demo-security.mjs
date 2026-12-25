import { fail } from '../utils/demo-http.mjs';
export function securityHeaders(res){
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
}
export function enforceOrigin(req,m){
 if(!['GET','HEAD'].includes(m)&&req.headers.origin){let origin;try{origin=new URL(req.headers.origin)}catch{fail(403,'Invalid origin.')}if(origin.host!==req.headers.host)fail(403,'Cross-origin request rejected.')}
}
