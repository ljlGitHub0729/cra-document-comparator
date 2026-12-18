(()=>{
 const $=id=>document.getElementById('generate'+id);let url=null,ready=false,reading=0,busy=false;
 function reset(){ready=false;$('Preview').textContent='';$('Run').disabled=true;$('Download').hidden=true;$('Status').textContent='';if(url)URL.revokeObjectURL(url);url=null;}
 const photos=new Map();
 function invalidateDownload(){
  if(url)URL.revokeObjectURL(url);
  url=null;$('Download').hidden=true;$('Download').removeAttribute('href');
  $('Status').textContent=ready?'照片已更新，可重新生成资料。':'';
 }
 const faces={Front:'正面',Back:'背面',Left:'左侧',Right:'右侧',Top:'顶部',Bottom:'底部'};
 for(const [key,label] of Object.entries(faces)){
  const card=document.createElement('div');
  card.innerHTML=`<strong>${label}</strong><span>使用默认图</span><img hidden alt="${label}预览"><small></small>
    <label>选择照片<input type="file" accept="image/jpeg,image/png" aria-label="${label}照片" name="${key}"></label>
    <button type="button" hidden>移除</button>`;
  const input=card.querySelector('input'),image=card.querySelector('img'),remove=card.querySelector('button');
  function select(file){
   if(image.hasAttribute('src'))URL.revokeObjectURL(image.src);
   image.removeAttribute('src');image.hidden=remove.hidden=!file;
   card.querySelector('span').hidden=!!file;
   card.querySelector('small').textContent=file?.name||'';
   card.querySelector('label').firstChild.nodeValue=file?'替换照片':'选择照片';
   if(file){photos.set(key,file);image.src=URL.createObjectURL(file);}
   else photos.delete(key);
   input.value='';$('ViewStatus').textContent='';invalidateDownload();
  }
  input.onchange=()=>{
   const file=input.files[0];if(!file)return;
   if(!['image/png','image/jpeg'].includes(file.type)||!file.size||file.size>12*1024*1024){
    input.value='';$('ViewStatus').textContent=label+'上传失败，请选择不超过 12 MB 的 JPG 或 PNG。';return;
   }
   select(file);
  };
  remove.onclick=()=>select(null);
  $('Views').append(card);
 }
 function clearViews(){
  for(const button of $('Views').querySelectorAll('button:not([hidden])'))button.click();
  $('ViewStatus').textContent='';
 }
 $('Yaml').onchange=async()=>{
  const revision=++reading,file=$('Yaml').files[0];if($('Editor').value.trim())clearViews();reset();$('Editor').value='';
  if(!file)return;
  if(file.size>1024*1024){$('Status').textContent='YAML 超过 1 MB';return;}
  $('Editor').disabled=true;$('Inspect').disabled=true;$('Status').textContent='正在读取 YAML…';
  try{
   const content=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
   if(revision!==reading)return;
   $('Editor').value=content;$('Status').textContent='已导入，可修改后提交检查。';
   $('Editor').dispatchEvent(new Event('yaml-imported'));
  }catch(e){if(revision===reading)$('Status').textContent='无法读取文件，请使用 UTF-8 编码的 YAML。';}
  finally{if(revision===reading){$('Editor').disabled=false;$('Inspect').disabled=false;}}
 };
 $('Remove').onclick=()=>{clearViews();++reading;$('Yaml').value='';$('Editor').value='';$('Editor').disabled=false;$('Inspect').disabled=false;reset();};
 $('Editor').oninput=()=>{reset();$('Status').textContent='内容已修改，请重新检查配置。';};
 ['ReportMode','FolderMode'].forEach(id=>$(id).onchange=()=>{reset();$('Status').textContent='生成方式已修改，请重新检查配置。';});
 async function run(action){
  if(busy||$('Editor').disabled)return;
  const content=$('Editor').value;
  if(!content.trim()){$('Status').textContent='请导入或粘贴 YAML 内容';return;}
  let body=new Blob([content],{type:'application/yaml;charset=utf-8'});
  if(body.size>1024*1024){$('Status').textContent='编辑后的 YAML 超过 1 MB';return;}
  if(action==='inspect')reset();
  if(action==='generate' && photos.size){
   const data=new FormData();data.append('yaml',body,'input.yaml');
   for(const [key,file] of photos)data.append(key,file);
   body=data;
  }
  busy=true;['Views','Yaml','Remove','Inspect','Run','Editor','Fields','FormSync','ReportMode','FolderMode'].forEach(x=>$(x).disabled=true);
  $('Status').textContent='正在处理，请勿关闭页面…';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),210000);
  try{
   const response=await fetch('/api/automatic-word/'+action,{method:'POST',body,signal:controller.signal,headers:{'X-Report-Mode':$('ReportMode').value,'X-Folder-Mode':$('FolderMode').value}});
   if(!response.ok){const data=await response.json();throw Error(data.error||'处理失败');}
   if(action==='inspect'){
    const data=await response.json();$('Preview').textContent=`项目号：${data.project}\n标准：${data.standard}\n报告模式：${data.report_mode==='tuya'?'Tuya 授权':'标准模式'}\n文件夹范围：${data.folder_mode==='minimal'?'仅生成资料':'全套文件夹＋生成资料'}\n${data.source}\n\n签名：\n${Object.entries(data.signatures).map(([k,v])=>k+'：'+v).join('\n')}\n\n图片资源：\n${data.photos.filter(p=>!/^ATT1\/(Front|Back|Left|Right|Top|Bottom) View\./i.test(p)).join('\n')}`;ready=true;$('Status').textContent='配置检查通过，可以生成资料。';
   }else{
    if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(await response.blob());$('Download').href=url;$('Download').download=response.headers.get('Content-Disposition')?.match(/filename="([A-Za-z0-9_-]+\.zip)"/)?.[1] || 'project-documents.zip';$('Download').hidden=false;$('Status').textContent='已生成。服务器临时文件已清理，请下载保存。';
   }
  }catch(e){$('Status').textContent=e.name==='AbortError'?'处理超时，请稍后重试':e.message;}
  finally{busy=false;clearTimeout(timer);['Views','Yaml','Remove','Inspect','Editor','FormSync','ReportMode','FolderMode'].forEach(x=>$(x).disabled=false);$('Fields').disabled=$('Fields').dataset.stale==='true';$('Run').disabled=!ready;}
 }
 $('Inspect').onclick=()=>run('inspect');$('Run').onclick=()=>{if(ready)run('generate');};
})();
