const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),fs=require('node:fs');
const {inspect}=require('../static/firmware-esp.js');
const digest=async b=>createHash('sha256').update(b).digest();
(async()=>{
 const b=Buffer.alloc(80);b[0]=0xe9;b[1]=1;b[23]=1;b.writeUInt32LE(4,28);b.set([1,2,3,4],32);b[47]=0xef^1^2^3^4;b.set(await digest(b.subarray(0,48)),48);
 const good=await inspect(b,digest);assert.match(good.integrity,/均一致/);
 const bad=Buffer.from(b);bad[32]^=1;assert.match((await inspect(bad,digest)).integrity,/SHA-256 校验不一致/);
 assert.match((await inspect(b.subarray(0,60),digest)).integrity,/截断/);
 const noHash=Buffer.from(b.subarray(0,48));noHash[23]=0;assert.equal((await inspect(noHash,digest)).fields.some(f=>f.name==='包内 SHA-256'),false);
 const extra=Buffer.concat([b,Buffer.from([1,2,3,4])]);assert.equal((await inspect(extra,digest)).fields.at(-1).length,4);
 assert.equal(await inspect(Buffer.alloc(100),digest),null);
 assert.ok((await inspect(b,async()=>{throw Error('unavailable')})).failure);
 if(process.argv[2]){const r=await inspect(fs.readFileSync(process.argv[2]),digest);assert.match(r.integrity,/均一致/);console.log(JSON.stringify({format:r.format,integrity:r.integrity,fields:r.fields},null,2));}
 console.log('ESP SHA-256 tests passed: valid, modified, truncated, absent, trailing bytes and unavailable digest.');
})().catch(e=>{console.error(e);process.exit(1)});
