(()=>{
 const $=id=>document.getElementById('generate'+id);let url=null,ready=false,reading=0,busy=false;
 function reset(){ready=false;$('Preview').textContent='';$('Confirm').checked=false;$('Confirm').disabled=true;$('Run').disabled=true;$('Download').hidden=true;$('Status').textContent='';if(url)URL.revokeObjectURL(url);url=null;}
 $('Yaml').onchange=async()=>{
  const revision=++reading,file=$('Yaml').files[0];reset();$('Editor').value='';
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
 $('Remove').onclick=()=>{++reading;$('Yaml').value='';$('Editor').value='';$('Editor').disabled=false;$('Inspect').disabled=false;reset();};
 $('Editor').oninput=()=>{reset();$('Status').textContent='内容已修改，请重新提交检查并确认资源。';};
 ['ReportMode','FolderMode'].forEach(id=>$(id).onchange=()=>{reset();$('Status').textContent='生成方式已修改，请重新检查配置。';});
 $('Confirm').onchange=()=>{$('Run').disabled=!ready||!$('Confirm').checked;};
 async function run(action){
  if(busy||$('Editor').disabled)return;
  const content=$('Editor').value;
  if(!content.trim()){$('Status').textContent='请导入或粘贴 YAML 内容';return;}
  const body=new Blob([content],{type:'application/yaml;charset=utf-8'});
  if(body.size>1024*1024){$('Status').textContent='编辑后的 YAML 超过 1 MB';return;}
  if(action==='inspect')reset();
  busy=true;['Yaml','Remove','Inspect','Run','Confirm','Editor','Fields','FormSync','ReportMode','FolderMode'].forEach(x=>$(x).disabled=true);
  $('Status').textContent='正在处理，请勿关闭页面…';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),210000);
  try{
   const response=await fetch('/api/automatic-word/'+action,{method:'POST',body,signal:controller.signal,headers:{'X-Report-Mode':$('ReportMode').value,'X-Folder-Mode':$('FolderMode').value,'X-Confirm-Resources':String(action==='generate'&&ready&&$('Confirm').checked)}});
   if(!response.ok){const data=await response.json();throw Error(data.error||'处理失败');}
   if(action==='inspect'){
    const data=await response.json();$('Preview').textContent=`项目号：${data.project}\n标准：${data.standard}\n报告模式：${data.report_mode==='tuya'?'Tuya 授权':'标准模式'}\n文件夹范围：${data.folder_mode==='minimal'?'仅生成资料':'全套文件夹＋生成资料'}\n${data.source}\n\n签名：\n${Object.entries(data.signatures).map(([k,v])=>k+'：'+v).join('\n')}\n\n图片资源：\n${data.photos.join('\n')}`;ready=true;$('Status').textContent='请核对并确认资源';
   }else{
    if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(await response.blob());$('Download').href=url;$('Download').download='project-documents.zip';$('Download').hidden=false;$('Status').textContent='已生成。服务器临时文件已清理，请下载保存。';
   }
  }catch(e){$('Status').textContent=e.name==='AbortError'?'处理超时，请稍后重试':e.message;}
  finally{busy=false;clearTimeout(timer);['Yaml','Remove','Inspect','Editor','FormSync','ReportMode','FolderMode'].forEach(x=>$(x).disabled=false);$('Fields').disabled=$('Fields').dataset.stale==='true';$('Confirm').disabled=!ready;$('Run').disabled=!ready||!$('Confirm').checked;}
 }
 $('Inspect').onclick=()=>run('inspect');$('Run').onclick=()=>{if(ready&&$('Confirm').checked)run('generate');};
})();
