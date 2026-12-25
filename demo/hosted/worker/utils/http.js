const svc=['Court-day assistance','Consultation','Document review'];
const cats=['Request issue','Privacy concern','Account issue','Other'];
const now=()=>new Date().toISOString();
const uuid=()=>crypto.randomUUID();
const closed=s=>['completed','declined','cancelled'].includes(s);
class HttpErr extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,msg)=>{throw new HttpErr(status,msg)};
const assert=(ok,status,msg)=>{if(!ok)fail(status,msg)};
const string=(v,n,max,min=1)=>{assert(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max,400,n+' must be '+min+'–'+max+' characters.');return v.trim()};
const dateCheck=v=>{assert(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,400,'Select a valid date.');return v};
const role=(u,...allowed)=>assert(allowed.includes(u.role),403,'This demo role cannot perform that action.');
const verified=u=>{role(u,'advocate');assert(u.verified,403,'Demo advocate review is pending.')};
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
async function body(req){assert((Number(req.headers.get('content-length'))||0)<=120000,413,'Payload too large.');const str=await req.text();assert(str.length<=120000,413,'Payload too large.');let b;try{b=JSON.parse(str||'{}')}catch{fail(400,'Invalid JSON body.')}assert(b&&typeof b==='object'&&!Array.isArray(b),400,'Invalid JSON body.');return b}
