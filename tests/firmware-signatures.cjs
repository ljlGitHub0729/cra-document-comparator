const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {inspect}=require('../static/firmware-signatures.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fw-signatures-'));
const run=args=>execFileSync('openssl',args,{cwd:dir,stdio:'pipe'});
const read=n=>new Uint8Array(fs.readFileSync(path.join(dir,n)));
try{
 fs.writeFileSync(path.join(dir,'payload'),'firmware sample payload');
 for(const type of ['RSA','ECDSA']){
 run(['req','-x509','-newkey',type==='RSA'?'rsa:2048':'ec',...(type==='ECDSA'?['-pkeyopt','ec_paramgen_curve:prime256v1']:[]),'-nodes','-keyout','key.pem','-out','cert.pem','-subj','/CN=Test Fixture','-days','1']);
 for(const format of ['DER','PEM']){
 run(['cms','-sign','-binary','-in','payload','-signer','cert.pem','-inkey','key.pem','-outform',format,'-out','signed','-md','sha256']);
 const result=inspect(read('signed'));assert.equal(result.status,'identified');assert.match(result.findings[0].signers[0].algorithm.name,new RegExp(type));assert.ok(result.findings[0].signers[0].signatureLength>0);
 const embedded=Buffer.concat([Buffer.alloc(37),Buffer.from(read('signed')),Buffer.alloc(19)]);assert.equal(inspect(embedded).findings[0].offset,37);
 console.log(type,format,'identified');
 }
 assert.equal(inspect(read('cert.pem')).status,'not_identified');assert.equal(inspect(read('cert.pem')).findings[0].category,'certificate');
 run(['x509','-in','cert.pem','-outform','DER','-out','cert.der']);assert.equal(inspect(read('cert.der')).findings[0].category,'certificate');
 run(['pkey','-in','key.pem','-pubout','-out','pub.pem']);assert.equal(inspect(read('pub.pem')).findings[0].category,'publicKey');assert.equal(inspect(read('pub.pem')).status,'not_identified');
 if(type==='RSA'){run(['cms','-sign','-binary','-in','payload','-signer','cert.pem','-inkey','key.pem','-keyopt','rsa_padding_mode:pss','-outform','DER','-out','pss']);assert.equal(inspect(read('pss')).findings[0].signers[0].algorithm.name,'RSA-PSS');}
 run(['crl2pkcs7','-nocrl','-certfile','cert.pem','-outform','DER','-out','unsigned']);assert.equal(inspect(read('unsigned')).status,'not_identified');
 }
 assert.equal(inspect(Buffer.from('-----BEGIN CMS-----\ninvalid\n-----END CMS-----')).status,'suspected');
 assert.equal(inspect(Buffer.alloc(4096)).status,'not_identified');
 assert.equal(inspect(require('node:crypto').randomBytes(65536)).status,'not_identified');
 console.log('Certificate-only, public-key-only, unsigned CMS, malformed and random input checks passed.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
