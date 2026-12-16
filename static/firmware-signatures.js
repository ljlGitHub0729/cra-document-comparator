/* Structural identification only. No signature verification or firmware execution.
 * CMS: RFC 5652; X.509/SPKI: RFC 5280. Definite-length ASN.1 only. */
(function(scope){
'use strict';
const names={'1.2.840.113549.1.1.1':'RSA','1.2.840.113549.1.1.10':'RSA-PSS','1.2.840.113549.1.1.5':'RSA / SHA-1','1.2.840.113549.1.1.11':'RSA / SHA-256','1.2.840.113549.1.1.12':'RSA / SHA-384','1.2.840.113549.1.1.13':'RSA / SHA-512','1.2.840.10045.2.1':'EC 公钥','1.2.840.10045.4.3.2':'ECDSA / SHA-256','1.2.840.10045.4.3.3':'ECDSA / SHA-384','1.2.840.10045.4.3.4':'ECDSA / SHA-512','1.2.840.10045.4.1':'ECDSA / SHA-1','1.3.101.112':'Ed25519','1.3.101.113':'Ed448','2.16.840.1.101.3.4.2.1':'SHA-256','2.16.840.1.101.3.4.2.2':'SHA-384','2.16.840.1.101.3.4.2.3':'SHA-512','1.3.14.3.2.26':'SHA-1','1.2.840.10045.3.1.7':'P-256','1.3.132.0.34':'P-384','1.3.132.0.35':'P-521'};
function node(b,p,end=b.length){const start=p,tag=b[p++];if(p>=end||(tag&31)===31)throw Error('无效 ASN.1 标签');let len=b[p++];if(len&128){const n=len&127;if(!n||n>4||p+n>end)throw Error('不支持不定长或截断 ASN.1');len=0;for(let i=0;i<n;i++)len=len*256+b[p++];}if(len>16*1024*1024||p+len>end)throw Error('ASN.1 长度超限或截断');return{tag,start,body:p,end:p+len,length:len};}
function children(b,n){const a=[];for(let p=n.body;p<n.end;){if(a.length>=256)throw Error('字段数量超限');const c=node(b,p,n.end);a.push(c);p=c.end;}return a;}
function oid(b,n){if(!n||n.tag!==6||!n.length)throw Error('缺少 OID');let values=[],v=0;for(let p=n.body;p<n.end;p++){v=v*128+(b[p]&127);if(!Number.isSafeInteger(v))throw Error('OID 超限');if(!(b[p]&128)){values.push(v);v=0;}else if(p===n.end-1)throw Error('截断 OID');}const first=values.shift();return [first<40?0:first<80?1:2,first<40?first:first<80?first-40:first-80,...values].join('.');}
function algorithm(b,n){if(!n||n.tag!==48)throw Error('缺少算法结构');const a=children(b,n),id=oid(b,a[0]);return{oid:id,name:names[id]||'未知算法 OID '+id,...(a[1]?.tag===6?{curve:names[oid(b,a[1])]||oid(b,a[1])}:{})};}
function classify(b,n){if(n.tag!==48)return null;const a=children(b,n);
 if(a[0]?.tag===6&&oid(b,a[0])==='1.2.840.113549.1.7.2'){
  if(a.length!==2||a[1].tag!==160)throw Error('SignedData 容器截断');const wrap=children(b,a[1]);if(wrap.length!==1||wrap[0].tag!==48)throw Error('SignedData 结构错误');const s=children(b,wrap[0]);if(s.length<4||s[0].tag!==2||s[1].tag!==49||s[2].tag!==48||s.at(-1).tag!==49)throw Error('SignedData 字段不完整');const content=children(b,s[2]);oid(b,content[0]);const signers=[];
  for(const signer of children(b,s.at(-1))){if(signer.tag!==48)throw Error('SignerInfo 结构错误');const f=children(b,signer);if(f[0]?.tag!==2||![48,128].includes(f[1]?.tag))throw Error('SignerInfo 缺少身份字段');const digest=algorithm(b,f[2]);let i=3;if(f[i]?.tag===160)i++;const alg=algorithm(b,f[i++]),sig=f[i++];if(sig?.tag!==4||!sig.length||f.length>i+1||(f.length===i+1&&f[i].tag!==161))throw Error('SignerInfo 缺少签名值');signers.push({algorithm:alg,digest,signatureOffset:sig.body,signatureLength:sig.length});}
  return{kind:'CMS / PKCS#7 SignedData',category:signers.length?'signature':'container',signers,note:signers.length?'已识别签名结构及非空签名值；未验签，未确认其对应整个升级包。':'容器没有 SignerInfo 签名，不计为升级包签名。'};
 }
 if(a.length===3&&a[0].tag===48&&a[1].tag===48&&a[2].tag===3&&a[2].length>1){const t=children(b,a[0]);const v=t[0]?.tag===160?1:0;if(t[v]?.tag===2&&t[v+1]?.tag===48&&t[v+2]?.tag===48&&t[v+3]?.tag===48&&t[v+4]?.tag===48&&t[v+5]?.tag===48){const pk=children(b,t[v+5]);if(pk.length!==2||pk[1].tag!==3)throw Error('无效证书公钥');return{kind:'X.509 证书',category:'certificate',algorithm:algorithm(b,a[1]),publicKey:algorithm(b,pk[0]),note:'已识别 X.509 证书。'};}}
 if(a.length===2&&a[0].tag===48&&a[1].tag===3&&a[1].length>1){return{kind:'SubjectPublicKeyInfo 公钥',category:'publicKey',algorithm:algorithm(b,a[0]),note:'已识别公钥。'};}
 return null;
}
function inspect(bytes){const findings=[],warnings=[];let attempts=0;const max=20000;const add=x=>{if(findings.length<200)findings.push(x);};
 for(let p=0;p<bytes.length;p++){
  if(findings.length>=200){warnings.push('识别结果达到 200 条上限，余下内容未扫描。');break;}
  if(bytes[p]===45&&bytes[p+1]===45&&bytes[p+5]===66){const text=new TextDecoder('ascii').decode(bytes.subarray(p,Math.min(bytes.length,p+1024*1024)));const head=/^-----BEGIN (CERTIFICATE|PUBLIC KEY|RSA PUBLIC KEY|PRIVATE KEY|RSA PRIVATE KEY|EC PRIVATE KEY|PKCS7|CMS|PGP SIGNATURE)-----/.exec(text);if(head){const label=head[1],endMarker='-----END '+label+'-----',end=text.indexOf(endMarker);const length=end<0?head[0].length:end+endMarker.length;let hit=null,reason='未解析的文本标记';try{if(end<0)throw Error('缺少结束标记或 PEM 超过 1 MB');const encoded=text.slice(head[0].length,end).replace(/\s/g,'');if(!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))throw Error('不支持的 PEM 编码');const decoded=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));const root=node(decoded,0);if(root.end!==decoded.length)throw Error('PEM 内存在额外数据');hit=classify(decoded,root);if(hit?.signers)hit.signers=hit.signers.map(s=>({...s,offsetBasis:'PEM 解码后数据，非原文件偏移'}));}catch(e){reason=e.message;}
   add({offset:p,length,encoding:'PEM',...(hit||{kind:label,category:/^(CMS|PKCS7|PGP SIGNATURE)$/.test(label)?'suspected':'material',note:reason+'；不计为已识别签名。'})});p+=length-1;continue;}}
  if(bytes[p]!==48)continue;if(++attempts>max){warnings.push('ASN.1 候选达到 20000 次解析上限，余下内容未解析。');break;}
  try{const n=node(bytes,p);const hit=classify(bytes,n);if(hit){add({offset:p,length:n.end-p,encoding:'DER',...hit});p=n.end-1;}}
  catch(e){/* Random bytes are not evidence of a signature. */}
 }
 const signed=findings.filter(x=>x.category==='signature'),suspected=findings.some(x=>x.category==='suspected');return{status:signed.length?'identified':suspected?'suspected':'not_identified',summary:signed.length?'已识别到数字签名结构（未验签）':suspected?'疑似数字签名，结构尚不能确认':'未识别到数字签名（不代表没有）',findings,warnings};
}
scope.FirmwareSignatures={inspect};if(typeof module!=='undefined')module.exports=scope.FirmwareSignatures;
})(globalThis);
