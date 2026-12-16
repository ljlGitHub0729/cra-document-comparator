/* Format references: Realtek Ameba OTA header, Manifest_TypeDef in
 * https://github.com/Ameba-AIoT/ameba-rtos/blob/master/component/soc/amebadplus/fwlib/include/ameba_secure_boot.h
 * https://github.com/Ameba-AIoT/ameba-rtos/blob/master/tools/scripts/image_process/manifest_manager.py
 * Independent structural reader; no firmware execution or signature verification. */
(function(scope){
const auth={0:['Ed25519',32,64],1:['ECDSA / secp192r1',48,48],2:['ECDSA / secp224r1',56,56],3:['ECDSA / P-256',64,64],6:['ECDSA / brainpoolP256r1',64,64],9:['ECDSA / Curve25519（厂商编号）',64,64],10:['ECDSA / secp192k1',48,48],11:['ECDSA / secp224k1',56,56],12:['ECDSA / secp256k1',64,64]};
const hashes={0:['SHA-256',32],1:['SHA-384',48],2:['SHA-512',64],3:['HMAC-SHA-256',32],4:['HMAC-SHA-384',48],5:['HMAC-SHA-512',64]};
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const populated=b=>b.length>0&&!b.every(v=>v===0xff)&&!b.every(v=>v===0);
async function inspect(b,digest){
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength),str=(p,n)=>String.fromCharCode(...b.subarray(p,p+n));
 const fields=[],regions=[],findings=[],warnings=[],checks=[];let base=0,limit=b.length,format=null,failure=null;
 if(b.length>=32&&str(8,4)==='OTA1'){
  format='Realtek OTA1 升级包';const count=view.getUint32(4,true),headerLen=view.getUint32(12,true),size=view.getUint32(20,true),start=view.getUint32(24,true),expected=view.getUint32(16,true);
  if(count!==1||headerLen!==24||start<32||start>b.length)return{format,fields,regions,findings,warnings:['OTA 包头数量或偏移暂不支持。'],integrity:'OTA 包头结构未能完整解析'};
  base=start;limit=Math.min(b.length,start+size);regions.push({offset:0,length:start,kind:'Realtek OTA 包头',status:'按包头字段解析'});
  fields.push({name:'OTA 声明载荷长度',offset:20,length:4,value:size,available:b.length-start},{name:'OTA 载荷起点',offset:24,length:4,value:start});
  const field={name:'OTA 32 位字节累加校验',offset:16,length:4,expected:'0x'+expected.toString(16),coverage:{offset:start,length:size}};fields.push(field);
  if(start+size>b.length){field.status='载荷截断';checks.push('OTA 载荷比声明少 '+(start+size-b.length)+' 字节');}
  else{let sum=0;for(let p=start;p<start+size;p++)sum=(sum+b[p])>>>0;field.actual='0x'+sum.toString(16);field.match=sum===expected;field.status=field.match?'一致':'不一致';checks.push('OTA 累加校验'+field.status);if(start+size<b.length)warnings.push('OTA 声明载荷之后还有 '+(b.length-start-size)+' 字节附加数据。');}
 }
 const pattern=str(base,8);if(!['COMPRESS','81958711'].includes(pattern))return format?{format,fields,regions,findings,warnings,integrity:checks.join('；')}:null;
 format=(format?format+' / ':'')+'Ameba Manifest'+(pattern==='COMPRESS'?'（压缩载荷）':'');
 if(base+400>limit)return{format,fields,regions,findings,warnings,integrity:'Manifest 字段截断'};
 const version=b[base+16],img=b[base+17],aid=b[base+18],hid=b[base+19],size=view.getUint32(base+24,true),a=auth[aid],h=hashes[hid];
 if(version!==1||img>3)return{format,fields,regions,findings,warnings:['仅支持 Manifest 版本 1、镜像类型 0–3。'],integrity:checks.join('；')||'Manifest 版本暂不支持'};
 const dataStart=base+4096,complete=dataStart+size<=limit;
 regions.push({offset:base,length:Math.min(4096,limit-base),kind:'Ameba Manifest',status:'版本 '+version});
 fields.push({name:'Manifest 签名算法编号',offset:base+18,length:1,value:aid,algorithm:a?.[0]||'未支持 / 未配置'},{name:'Manifest 摘要算法编号',offset:base+19,length:1,value:hid,algorithm:h?.[0]||'未支持 / 未配置'},{name:'Manifest 载荷长度',offset:base+24,length:4,value:size,available:Math.max(0,limit-dataStart)});
 if(dataStart<limit)regions.push({offset:dataStart,length:Math.min(size,limit-dataStart),kind:pattern==='COMPRESS'?'压缩载荷':'Manifest 载荷',status:complete?'按声明长度定位':'长度不足'});
 if(a){
  const key=b.subarray(base+112,base+112+a[1]),sig=b.subarray(base+256,base+256+a[2]);
  if(populated(key))findings.push({kind:'Ameba 签名公钥',category:'publicKey',offset:base+112,length:a[1],encoding:'Manifest',algorithm:{name:a[0]},note:'已识别公钥字段。'});
  if(populated(sig))findings.push({kind:'Ameba Manifest 数字签名',category:populated(key)?'signature':'suspected',offset:base+256,length:a[2],encoding:'Manifest / raw',signers:[{algorithm:{name:a[0],id:aid},imageDigest:{name:h?.[0]||'未知',id:hid},signatureOffset:base+256,signatureLength:a[2],signedRegion:{offset:base,length:256}}],note:'签名字段已填充；未验签。'});
  else fields.push({name:'Manifest 签名字段',offset:base+256,length:a[2],status:'未填充'});
 }else if(populated(b.subarray(base+256,base+400)))findings.push({kind:'Ameba 签名字段',category:'suspected',offset:base+256,length:144,encoding:'Manifest',note:'签名字段有数据，算法编号暂不支持。'});
 if(h&&populated(b.subarray(base+48,base+48+h[1]))){
  const f={name:'Manifest '+h[0],offset:base+48,length:h[1],expected:hex(b.subarray(base+48,base+48+h[1])),coverage:{offset:dataStart,length:size}};fields.push(f);
  if(!complete){f.status='载荷截断，无法完整比较';checks.push('Manifest 载荷长度不足');}
  else if(hid>=3){f.status='已识别 HMAC，未提供密钥';checks.push('已识别 HMAC');}
  else if(pattern!=='COMPRESS'){f.status='已识别摘要，非压缩镜像的子镜像范围尚未解析';checks.push('摘要范围待解析');}
  else{try{f.actual=hex(new Uint8Array(await digest(h[0],b.subarray(dataStart,dataStart+size))));f.match=f.actual===f.expected;f.status=f.match?'一致':'不一致';checks.push('Manifest '+h[0]+' '+f.status);}catch(e){failure=e.message;f.status='未完成计算';f.reason=failure;checks.push('摘要暂未完成比较');}}
 }
 return{format,fields,regions,findings,warnings,integrity:checks.join('；')||'未识别到可比较的校验字段',failure};
}
scope.FirmwareRealtek={inspect};if(typeof module!=='undefined')module.exports=scope.FirmwareRealtek;
})(globalThis);
