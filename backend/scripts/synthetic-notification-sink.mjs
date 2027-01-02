// Disposable loopback-only receiver for synthetic delivery demonstrations.
// In-memory acknowledgments vanish on restart; not a real provider or production sink.
import {createServer} from 'node:http';
if(process.env.SYNTHETIC_ONLY!=='true'||process.env.APPROVE_SYNTHETIC_NOTIFICATION_DELIVERY!=='true')throw Error('Explicit synthetic delivery approval required.');
const port=Number(process.env.SYNTHETIC_NOTIFICATION_SINK_PORT||18091);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid test sink port.');
const receipts=new Set();
const server=createServer({requestTimeout:5000,headersTimeout:5000},async(req,res)=>{
 if(req.method!=='POST'||req.url!=='/deliver'){res.writeHead(404).end();return}
 let raw='';
 try{
  for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>2048){res.writeHead(413).end();req.destroy();return}}
  const x=JSON.parse(raw),key=req.headers['idempotency-key'];
  if(x.syntheticOnly!==true||!['email','sms','push'].includes(x.channel)||typeof x.eventId!=='string'||
   !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.eventId)||
   typeof x.eventType!=='string'||!Number.isInteger(x.version)||x.version<1||
   Object.keys(x).sort().join(',')!=='channel,eventId,eventType,syntheticOnly,version'||key!==x.eventId+':'+x.channel){
   res.writeHead(400).end();return;
  }
  if(!receipts.has(key)){if(receipts.size>=10000){res.writeHead(503).end();return}receipts.add(key);}
  res.writeHead(204,{'X-Synthetic-Ack':key}).end();
 }catch{if(!res.headersSent)res.writeHead(400);res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({event:'synthetic_sink_listening',port})));
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>server.close());
