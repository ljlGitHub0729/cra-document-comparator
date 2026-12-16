importScripts('engine.js');
self.onmessage=async({data})=>{try{
 PA._isEn=false;
 if(data.keys)PA.tlsdec.parseKeylog(data.keys,'本次密钥');
 const bytes=data.demo?PA.gen.demo():new Uint8Array(await data.file.arrayBuffer());
 const progress=(f,msg)=>self.postMessage({type:'progress',message:msg||'正在解析抓包…'});
 const cap=await PA.cap.parse(bytes,{},progress);
 const m=await PA.an.analyze(cap,{},progress);
 function clean(v,depth=0,seen=new WeakSet()){
  if(v===null||typeof v!=='object')return typeof v==='bigint'?String(v):v;
  if(ArrayBuffer.isView(v))return {bytes:v.byteLength,hexPreview:Array.from(new Uint8Array(v.buffer,v.byteOffset,Math.min(v.byteLength,256))).map(x=>x.toString(16).padStart(2,'0')).join(' ')};
  if(v instanceof ArrayBuffer)return {bytes:v.byteLength};
  if(depth>6)return '[深层数据省略]';if(seen.has(v))return '[循环引用]';seen.add(v);
  const out=Array.isArray(v)?v.slice(0,200).map(x=>clean(x,depth+1,seen)):Object.fromEntries(Object.entries(v).filter(([k])=>!['raw','cap','buffer'].includes(k)).map(([k,x])=>[k,clean(x,depth+1,seen)]));seen.delete(v);return out;
 }
 const sections={};const counts={};
 for(const [key,list] of Object.entries({packets:m.packets,streams:m.streams,hosts:m.hosts,dns:m.dns.tx,http:m.http,tls:m.tls,certs:m.certs,files:m.files,creds:m.creds,tokens:m.tokens,findings:m.findings})){
 counts[key]=(list||[]).length;sections[key]=(list||[]).slice(0,10000).map(x=>clean(x));
 }
 self.postMessage({type:'complete',result:{name:data.demo?'演示抓包':data.file.name,counts,sections,bytes:m.bytes,limits:clean(m.limits),warnings:m.warns,notice:'每类最多保留 10000 条结果；嵌套数组最多 200 项，二进制仅显示前 256 字节。报告为辅助分析，不代表已确认攻击。'}});
}catch(e){self.postMessage({type:'error',message:e.message||String(e)})}};
