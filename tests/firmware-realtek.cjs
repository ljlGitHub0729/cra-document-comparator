const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const {inspect}=require('../static/firmware-realtek.js');
const digest=async (alg,b)=>crypto.createHash(alg.replace('-','').toLowerCase()).update(b).digest();
(async()=>{
 const payload=Buffer.from('compressed payload fixture'),b=Buffer.alloc(32+4096+payload.length,255),v=32;
 b.writeUInt32LE(1,4);b.write('OTA1',8);b.writeUInt32LE(24,12);b.writeUInt32LE(b.length-32,20);b.writeUInt32LE(32,24);b.write('COMPRESS',v);b[v+16]=1;b[v+17]=1;b[v+18]=0;b[v+19]=0;b.writeUInt32LE(payload.length,v+24);payload.copy(b,v+4096);(await digest('SHA-256',payload)).copy(b,v+48);
 const key=crypto.generateKeyPairSync('ed25519');key.publicKey.export({type:'spki',format:'der'}).subarray(-32).copy(b,v+112);crypto.sign(null,b.subarray(v,v+256),key.privateKey).copy(b,v+256);
 const checksum=()=>b.writeUInt32LE(b.subarray(32).reduce((a,x)=>(a+x)>>>0,0),16);checksum();
 const good=await inspect(b,digest);assert.ok(good.findings.some(f=>f.category==='signature'&&f.signers[0].algorithm.name==='Ed25519'));assert.ok(good.fields.find(f=>f.name==='Manifest SHA-256').match);assert.ok(good.fields.find(f=>f.name==='OTA 32 位字节累加校验').match);
 const cut=await inspect(b.subarray(0,b.length-6),digest);assert.match(cut.integrity,/少 6 字节/);assert.equal(cut.fields.find(f=>f.name==='Manifest SHA-256').actual,undefined);
 b[b.length-1]^=1;const bad=await inspect(b,digest);assert.equal(bad.fields.find(f=>f.name==='Manifest SHA-256').match,false);
 b.fill(255,v+256,v+400);assert.equal((await inspect(b,digest)).findings.some(f=>f.category==='signature'),false);
 b[v+18]=3;crypto.randomFillSync(b,v+112,64);crypto.randomFillSync(b,v+256,64);assert.equal((await inspect(b,digest)).findings.find(f=>f.category==='signature').signers[0].algorithm.name,'ECDSA / P-256');
 b[v+19]=3;assert.equal((await inspect(b,digest)).fields.find(f=>f.name==='Manifest HMAC-SHA-256').actual,undefined);
 assert.equal(await inspect(Buffer.alloc(2000),digest),null);
 if(process.argv[2]){const actual=await inspect(fs.readFileSync(process.argv[2]),digest);console.log(JSON.stringify(actual,null,2));assert.match(actual.integrity,/少 6 字节/);assert.equal(actual.findings.find(f=>f.category==='signature').signers[0].algorithm.name,'Ed25519');}
 console.log('Realtek tests passed: signed manifest, SHA-256, checksum, truncated, modified, empty signature, ECDSA ID, HMAC and unknown format.');
})().catch(e=>{console.error(e);process.exit(1)});
