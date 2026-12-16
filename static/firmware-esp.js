/* ESP extended image format; https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/firmware-image-format.html */
(function(scope){
async function inspect(bytes, digest){
 if(bytes.length<24||bytes[0]!==0xe9||bytes[1]<1||bytes[1]>16||bytes[23]>1)return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),fields=[],regions=[];let p=24,checksum=0xef;
 for(let i=0;i<bytes[1];i++){
  if(p+8>bytes.length)return null;
  const size=view.getUint32(p+4,true),address=view.getUint32(p,true);
  if(size>bytes.length-p-8)return null;
  regions.push({offset:p,length:8,kind:'ESP 段 '+i+' 包头',status:'加载地址 0x'+address.toString(16)});p+=8;
  regions.push({offset:p,length:size,kind:'ESP 段 '+i+' 数据',status:'按段长度定位'});
  for(let j=p;j<p+size;j++)checksum^=bytes[j];p+=size;
 }
 const end=Math.ceil((p+1)/16)*16;if(end>bytes.length)return null;
 for(let i=p;i<end-1;i++)if(bytes[i]!==0)return null;
 const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
 fields.push({name:'ESP 段数据 XOR 校验和',offset:end-1,length:1,expected:bytes[end-1],actual:checksum,match:bytes[end-1]===checksum,coverage:'全部段数据，初始值 0xEF'});
 fields.push({name:'SHA-256 附加标志',offset:23,length:1,value:bytes[23]});
 let integrity=bytes[end-1]===checksum?'段数据 XOR 校验一致':'段数据 XOR 校验不一致',failure=null,tail=end;
 if(bytes[23]===1){
  if(end+32>bytes.length){integrity='SHA-256 校验字段截断';fields.push({name:'包内 SHA-256',offset:end,length:bytes.length-end,status:'截断，需要 32 字节'});tail=bytes.length;}
  else{
   const field={name:'包内 SHA-256',offset:end,length:32,expected:hex(bytes.subarray(end,end+32)),coverage:{offset:0,length:end},status:'待计算'};fields.push(field);regions.push({offset:end,length:32,kind:'ESP SHA-256 摘要',status:'包内存储的校验值'});tail=end+32;
   try{field.actual=hex(new Uint8Array(await digest(bytes.subarray(0,end))));field.match=field.expected===field.actual;field.status=field.match?'一致':'不一致';integrity=field.match?(bytes[end-1]===checksum?'包内 SHA-256 与段数据 XOR 校验均一致':'SHA-256 一致，段数据 XOR 校验不一致'):'包内 SHA-256 校验不一致';}
   catch(e){failure=e.message;field.status='未完成计算';field.reason=failure;integrity='已识别包内 SHA-256，暂未完成比较';}
  }
 }
 if(tail<bytes.length){regions.push({offset:tail,length:bytes.length-tail,kind:'ESP 镜像后的附加数据',status:'用途未识别，未纳入上述 SHA-256 范围'});fields.push({name:'镜像后的附加数据',offset:tail,length:bytes.length-tail,note:'用途未识别，未纳入镜像摘要范围'});}
 regions.unshift({offset:0,length:24,kind:'ESP 镜像包头',status:'扩展镜像格式'});
 return{format:'ESP 扩展镜像（芯片 ID '+view.getUint16(12,true)+'）',integrity,fields,regions,failure};
}
scope.FirmwareESP={inspect};if(typeof module!=='undefined')module.exports=scope.FirmwareESP;
})(globalThis);
