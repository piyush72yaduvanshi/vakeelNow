import {createConnection} from 'node:net';
// clamd INSTREAM protocol: null-terminated command, big-endian length, bytes, zero length.
export function createClamdScanner(port=3310){
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid local scanner port.');
 return {scan(bytes){
  if(!Buffer.isBuffer(bytes)||bytes.length<8||bytes.length>65536)throw Error('Invalid bounded scan payload.');
  return new Promise((resolve,reject)=>{
   const socket=createConnection({host:'127.0.0.1',port});let response=Buffer.alloc(0),settled=false;
   const timer=setTimeout(()=>finish(Error('Scanner timeout.')),3000);
   function finish(error,value){if(settled)return;settled=true;clearTimeout(timer);socket.destroy();error?reject(error):resolve(value)}
   socket.on('error',()=>finish(Error('Scanner unavailable.')));
   socket.on('close',()=>finish(Error('Incomplete scanner response.')));
   socket.on('connect',()=>{const length=Buffer.alloc(4);length.writeUInt32BE(bytes.length);socket.write(Buffer.concat([Buffer.from('zINSTREAM\0'),length,bytes,Buffer.alloc(4)]))});
   socket.on('data',chunk=>{
    if(response.length+chunk.length>1024)return finish(Error('Oversized scanner response.'));
    response=Buffer.concat([response,chunk]);const end=response.indexOf(0);if(end<0)return;
    if(end!==response.length-1)return finish(Error('Unexpected scanner response.'));
    const result=response.subarray(0,end).toString('ascii');
    if(result==='stream: OK')return finish(null,'clean');
    if(/^stream: [\x20-\x7e]{1,200} FOUND$/.test(result))return finish(null,'blocked');
    finish(Error('Scanner returned no conclusive verdict.'));
   });
  });
 }};
}
