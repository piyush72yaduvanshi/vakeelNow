import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readSecret,requireSecret} from '../../src/config/secrets.mjs';
test('secret file support rejects missing, ambiguous and empty values without revealing content',t=>{
 const d=mkdtempSync(join(tmpdir(),'vn-secret-'));t.after(()=>rmSync(d,{recursive:true,force:true}));
 const file=join(d,'secret');writeFileSync(file,'fake-value\n',{mode:0o600});
 assert.equal(requireSecret('TOKEN',{TOKEN_FILE:file}),'fake-value');
 assert.equal(requireSecret('TOKEN',{TOKEN:'direct'}),'direct');
 assert.throws(()=>readSecret('TOKEN',{TOKEN:'direct',TOKEN_FILE:file}),/Ambiguous/);
 assert.throws(()=>requireSecret('TOKEN',{}),/Missing secret/);
 assert.throws(()=>requireSecret('TOKEN',{TOKEN_FILE:file+'-missing'}),/Cannot read configured secret/);
 writeFileSync(file,'\n');assert.throws(()=>requireSecret('TOKEN',{TOKEN_FILE:file}),/Cannot read configured secret/);
});
