import test from 'node:test';
import assert from 'node:assert/strict';
import {validateUpload} from '../../src/module/tenant/uploads/uploads.routes.mjs';
const pdf=Buffer.from('%PDF-1.4 fictional').toString('base64');
test('fictional quarantine checks canonical encoding, filename, size and media signature',()=>{
 const result=validateUpload({filename:'sample.pdf',mediaType:'application/pdf',base64:pdf});
 assert.equal(result.bytes.toString(),'%PDF-1.4 fictional');
 assert.match(result.sha256,/^[a-f0-9]{64}$/);
 const input={filename:'sample.pdf',mediaType:'application/pdf',base64:pdf};
 for(const change of [{filename:'../sample.pdf'},{filename:'sample.png'},{base64:pdf+'='},{base64:Buffer.alloc(65537).toString('base64')},{base64:Buffer.from('not a file').toString('base64')}])assert.throws(()=>validateUpload({...input,...change}),e=>e.status===400);
});
