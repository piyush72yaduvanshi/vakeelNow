import amqp from 'amqplib';
export const queueName='vakeelnow.synthetic.events.v1';
const timeout=(promise,ms)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Broker confirmation timeout.')),ms);
 promise.then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)});
});
export function validateBrokerUrl(input,allowLoopbackTest=false){
 const url=new URL(input);
 if(url.protocol!=='amqps:'&&!(allowLoopbackTest&&url.protocol==='amqp:'&&url.hostname==='127.0.0.1'))throw Error('Broker TLS required.');
 if(!url.hostname||!url.username||!url.password||url.hash||url.search)throw Error('Explicit broker identity and fixed origin required.');
 return url.href;
}
export async function createRabbitPublisher({url,allowLoopbackTest=false,connect=amqp.connect}){
 const connection=await connect(validateBrokerUrl(url,allowLoopbackTest),{timeout:3000,rejectUnauthorized:true});
 connection.on('error',()=>{});
 let channel;
 try{
  channel=await timeout(connection.createConfirmChannel(),3000);
  channel.on('error',()=>{});
  await timeout(channel.assertQueue(queueName,{durable:true,arguments:{'x-queue-type':'quorum'}}),3000);
 }catch(e){void connection.close().catch(()=>{});throw e}
 let pending=false,failed=false,returned=null;
 channel.on('return',msg=>{returned=msg.properties.messageId});
 channel.on('close',()=>{failed=true});
 return {
  async publish(event){
   if(pending||failed)throw Error('Broker channel unavailable.');
   if(!/^[0-9a-f-]{36}$/.test(event.eventId)||!Number.isInteger(event.version)||event.version<1||!['submitted','proposed','confirmed','completed','declined','cancelled'].includes(event.type))throw Error('Invalid synthetic event.');
   pending=true;returned=null;
   try{
    const payload=Buffer.from(JSON.stringify({schemaVersion:1,syntheticOnly:true,eventId:event.eventId,type:event.type,version:event.version}));
    await timeout(new Promise((resolve,reject)=>channel.sendToQueue(queueName,payload,{persistent:true,mandatory:true,messageId:event.eventId,contentType:'application/json'},err=>err?reject(err):resolve())),3000);
    if(returned===event.eventId)throw Error('Unroutable event.');
   }catch(e){failed=true;throw e}finally{pending=false}
  },
  async close(){failed=true;await timeout(connection.close(),3000).catch(()=>{})}
 };
}
