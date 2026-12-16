const toolButtons=document.querySelectorAll('.tool-tab');
toolButtons.forEach(button=>button.addEventListener('click',()=>{
  if(button.dataset.tool==='packet'){window.open('packetlens/','toolbox-packet');return;}
  ['compare','cyclonedx','replace','generate','packet','firmware','applicability'].forEach(tool=>document.querySelector(`#${tool}Tool`).hidden=button.dataset.tool!==tool);
  toolButtons.forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
}));
const bomForm=document.querySelector('#bomForm'),bomInput=document.querySelector('#bomFile');
const bomResult=document.querySelector('#bomResult'),bomError=document.querySelector('#bomError');
const bomKind=document.querySelector('#bomKind');
bomKind.addEventListener('change',()=>{bomResult.hidden=true;bomError.hidden=true;bomInput.value='';bomInput.accept=bomKind.value==='csaf'?'.json':'.json,.xml,.cdx,.bom';bomInput.closest('.dropzone').querySelector('strong').textContent=bomKind.value==='csaf'?'选择 CSAF 2.0 JSON 文件':'选择 CycloneDX JSON 或 XML 文件';bomInput.closest('.dropzone').querySelector('em').textContent='点击选择文件';});
bomInput.addEventListener('change',()=>{bomResult.hidden=true;bomError.hidden=true;});
bomForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const file=bomInput.files[0];if(!file)return;
  const button=document.querySelector('#bomSubmit'),progress=document.querySelector('#bomProgress');
  if(button.disabled)return;
  bomError.hidden=true;bomResult.hidden=true;
  if(file.size>120*1024*1024){bomError.textContent='文件超过 120 MB，请选择较小的 BOM 文件。';bomError.hidden=false;return;}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
  button.disabled=true;bomInput.disabled=true;bomKind.disabled=true;progress.hidden=false;
  try{
    const response=await fetch(`/api/${bomKind.value}/validate`,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,signal:controller.signal});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'校验失败');
    if(bomKind.value==='csaf'){
      bomResult.innerHTML=`<h2>${result.valid?'CSAF 2.0 Schema 格式校验通过':'CSAF 2.0 格式校验未通过'}</h2><p>${esc(file.name)}</p><p class="notice">${esc(result.scope)}</p>${result.errors.length?`<h3>需要修改${result.errorsTruncated?'（仅显示前 100 项）':''}</h3><div class="table-wrap"><table><thead><tr><th>字段位置</th><th>原因</th><th>修改建议</th></tr></thead><tbody>${result.errors.map(e=>`<tr><td>${esc(e.path)}</td><td>${esc(e.message)}</td><td>${esc(e.suggestion)}</td></tr>`).join('')}</tbody></table></div>`:''}`;
      bomResult.hidden=false;return;
    }
    bomResult.innerHTML=`<div class="section-heading"><div><span class="step">02</span><h2>${result.valid?'格式校验通过':'格式校验未通过'}</h2></div><span class="bom-badge ${result.valid?'good':'bad'}">${result.valid?'PASS':'FAIL'}</span></div>
      <p class="bom-description">${esc(file.name)} · ${esc(result.format)} · CycloneDX ${esc(result.version)} · ${result.componentCount} 个组件（含嵌套及主组件）</p>
      <p class="bom-description">格式通过表示符合所选版本的结构规则，不代表组件清单完整或不存在漏洞。</p>
      ${result.errors.length?`<h3>需要修正的字段${result.errorsTruncated?'（仅显示前 100 项）':''}</h3><div class="table-wrap"><table><thead><tr><th>位置</th><th>原因</th></tr></thead><tbody>${result.errors.map(e=>`<tr><td>${esc(e.path)}</td><td>${esc(e.message)}</td></tr>`).join('')}</tbody></table></div>`:''}
      <h3>组件清单${result.componentCount>500?'（仅显示前 500 项）':''}</h3>
      ${result.components.length?`<div class="table-wrap"><table><thead><tr><th>组件名称</th><th>版本</th><th>Package URL</th></tr></thead><tbody>${result.components.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.version)||'—'}</td><td>${esc(c.purl)||'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">文件中没有组件条目。</p>'}`;
    bomResult.hidden=false;
  }catch(error){bomError.textContent=error.name==='AbortError'?'校验超过 2 分钟，请重试。':error instanceof TypeError?'无法连接本地服务，请确认服务已启动。':error.message;bomError.hidden=false;}
  finally{clearTimeout(timer);button.disabled=false;bomInput.disabled=false;bomKind.disabled=false;progress.hidden=true;}
});
