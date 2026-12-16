/* Static inspection only: no firmware execution, no network requests. */
let result;
function emit(type){postMessage({type,result});}
function log(stage,status,message){result.steps.push({stage,status,message});emit('partial');}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function hex(n){return '0x'+n.toString(16).toUpperCase();}
self.onmessage=async({data:{file}})=>{
 result={schemaVersion:1,name:file.name,size:file.size,status:'running',sha256:null,format:'未知 / 私有升级包',encryption:'无法判断',signature:'未识别到受支持的签名结构',integrity:'未识别到可验证的校验项',entropy:[],regions:[],fields:[],steps:[],limitations:['高熵可能来自压缩或加密，不能据此确认加密算法或强度。','未识别到签名不代表没有签名；私有格式和原始签名可能无法识别。','文件指纹不是厂商提供的完整性证明；静态分析不验证设备是否强制执行升级校验。']};emit('partial');
 try{
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);log('读取文件','完成','已读取 '+bytes.length+' 字节；未执行固件。');
 try{if(!self.crypto?.subtle)throw Error('当前页面不是安全上下文，请使用 HTTPS 或 localhost');result.sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');log('文件指纹','完成','计算整个原始文件的 SHA-256。');}catch(e){log('文件指纹','失败',e.message);}
 const block=Math.max(4096,Math.ceil(bytes.length/1024));let high=0,total=0;
 for(let offset=0;offset<bytes.length;offset+=block){const end=Math.min(bytes.length,offset+block),counts=new Uint32Array(256);let printable=0;for(let i=offset;i<end;i++){counts[bytes[i]]++;if(bytes[i]>=32&&bytes[i]<=126)printable++;}let entropy=0;for(const n of counts)if(n){const p=n/(end-offset);entropy-=p*Math.log2(p);}result.entropy.push({offset,length:end-offset,entropy:+entropy.toFixed(4),printableRatio:+(printable/(end-offset)).toFixed(4)});if(entropy>=7.5)high+=end-offset;total+=end-offset;if(result.entropy.length%64===0)emit('partial');}
 result.encryption=high/total>=0.5?'存在大面积高熵区段：压缩或加密候选，无法确认':'未见大面积高熵特征，不能排除局部加密';log('熵分析','完成','窗口 '+block+' 字节；熵 ≥ 7.5 的区段占 '+(high/total*100).toFixed(1)+'%。阈值仅用于定位。');
 const magics=[['gzip',[31,139,8]],['ZIP',[80,75,3,4]],['XZ',[253,55,122,88,90,0]],['SquashFS（小端）',[104,115,113,115]],['ELF',[127,69,76,70]],['U-Boot legacy uImage',[39,5,25,86]],['FIT/FDT',[208,13,254,237]]];
 for(const [name,magic] of magics){let hits=0;for(let i=0;i<=bytes.length-magic.length;i++){if(bytes[i]===magic[0]&&magic.every((b,k)=>bytes[i+k]===b)){if(hits++<100)result.regions.push({offset:i,length:magic.length,kind:name,status:'魔数候选，区段终点未确定'});if(i===0)result.format=name+'（魔数识别）';}}if(hits>100)log('格式扫描','受限',name+' 命中超过 100 条，仅保留前 100 条。');}
 log('格式扫描','完成','已识别 '+result.regions.length+' 个候选标记；嵌入魔数可能误匹配。');
 if(bytes.length>=64&&view.getUint32(0)===0x27051956){
  result.format='U-Boot legacy uImage';const header=bytes.slice(0,64),expectedHeader=view.getUint32(4),size=view.getUint32(12),expectedData=view.getUint32(24);header.fill(0,4,8);const actualHeader=crc32(header);const fits=size<=bytes.length-64;const actualData=fits?crc32(bytes.subarray(64,64+size)):null;
  result.fields.push({name:'包头 CRC32',offset:4,length:4,expected:hex(expectedHeader),actual:hex(actualHeader),coverage:'字节 0–63，CRC 字段清零',match:expectedHeader===actualHeader},{name:'载荷长度',offset:12,length:4,value:size},{name:'载荷 CRC32',offset:24,length:4,expected:hex(expectedData),actual:actualData===null?'载荷不完整':hex(actualData),coverage:'偏移 64，长度 '+size,match:fits&&expectedData===actualData},{name:'压缩类型编号',offset:31,length:1,value:bytes[31]});
  result.regions.push({offset:0,length:64,kind:'uImage 包头',status:'已解析'},...(fits?[{offset:64,length:size,kind:'uImage 载荷',status:'按包头长度定位'}]:[]));
  result.integrity=!fits?'无法验证：载荷截断':expectedHeader===actualHeader&&expectedData===actualData?'包头及载荷 CRC32 匹配（不是数字签名）':'CRC32 不匹配';log('uImage 完整性','完成',result.integrity);
 }
 try{
  importScripts('firmware-esp.js?v=1');
  const esp=await FirmwareESP.inspect(bytes,async b=>{if(!self.crypto?.subtle)throw Error('SHA-256 计算需要 HTTPS 或 localhost');return crypto.subtle.digest('SHA-256',b);});
  if(esp){result.format=esp.format;result.integrity=esp.integrity;result.fields.push(...esp.fields);result.regions.push(...esp.regions);log('ESP 包内完整性',esp.failure?'失败':'完成',esp.integrity+(esp.failure?'：'+esp.failure:''));}
 }catch(e){log('ESP 镜像解析','失败',e.message);}
 let platformSignatures=[];
 try{
  importScripts('firmware-realtek.js?v=1');
  const rtl=await FirmwareRealtek.inspect(bytes,async (algorithm,b)=>{if(!self.crypto?.subtle)throw Error('摘要计算需要 HTTPS 或 localhost');return crypto.subtle.digest(algorithm,b);});
  if(rtl){result.format=rtl.format;result.integrity=rtl.integrity;if(rtl.format.includes('压缩载荷'))result.encryption='已识别压缩封装；是否另有加密尚无法确定';result.fields.push(...rtl.fields);result.regions.push(...rtl.regions);platformSignatures=rtl.findings;for(const warning of rtl.warnings)log('Realtek 格式','受限',warning);log('Realtek 包内完整性',rtl.failure?'失败':'完成',rtl.integrity);}
 }catch(e){log('Realtek 镜像解析','失败',e.message);}
 try{
  importScripts('firmware-signatures.js?v=2');
  result.signatureAnalysis=FirmwareSignatures.inspect(bytes);
  result.signatureAnalysis.findings.push(...platformSignatures);
  if(result.signatureAnalysis.findings.some(f=>f.category==='signature')){result.signatureAnalysis.status='identified';result.signatureAnalysis.summary='已识别到数字签名结构（未验签）';}
  else if(result.signatureAnalysis.findings.some(f=>f.category==='suspected')){result.signatureAnalysis.status='suspected';result.signatureAnalysis.summary='疑似数字签名，结构尚不能确认';}
  result.signature=result.signatureAnalysis.summary;
  for(const f of result.signatureAnalysis.findings)result.regions.push({offset:f.offset,length:f.length,kind:f.kind,status:f.category==='signature'?'已识别签名结构，未验签':f.note});
  for(const warning of result.signatureAnalysis.warnings)log('签名识别','受限',warning);
  log('签名与算法','完成',result.signature+'；证书、公钥单独列出，不执行验签。');
 }catch(e){log('签名识别','失败',e.message);}
 result.status=result.steps.some(s=>s.status==='失败')?'partial':'complete';emit('complete');
 }catch(e){result.status='partial';log('分析中断','失败',e.message||String(e));emit('complete');}
};
