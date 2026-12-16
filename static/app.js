const form=document.querySelector('#uploadForm'),results=document.querySelector('#results'),loading=document.querySelector('#loading'),errorBox=document.querySelector('#error');let data=null,activeFilter='all';
document.querySelectorAll('.dropzone input').forEach(input=>input.addEventListener('change',()=>{const zone=input.closest('.dropzone'),em=zone.querySelector('em');zone.classList.toggle('ready',input.files.length>0);em.textContent=input.files[0]?.name||'选择文件'}));
form.addEventListener('submit',async e=>{
  e.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  if(button.disabled)return;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),120000);
  button.disabled=true;errorBox.hidden=true;loading.hidden=false;
  try{
    const body=new FormData(form);body.set('review_options',JSON.stringify(await window.prepareReviewOptions()));
    const response=await fetch('/api/compare',{method:'POST',body,signal:controller.signal});
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error(`服务器返回 ${response.status}，请检查服务及上传大小限制。`);
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||'比对失败');
    data=payload;render();window.onReviewReady(payload);results.hidden=false;results.scrollIntoView({behavior:'smooth'});
  }catch(err){
    errorBox.textContent=err.name==='AbortError'?'处理超过 2 分钟，请重试。':err instanceof TypeError?'无法连接本地服务，请确认服务已启动后重试。':err.message;
    errorBox.hidden=false;
  }finally{clearTimeout(timer);loading.hidden=true;button.disabled=false;}
});
document.querySelector('#reset').onclick=()=>{form.querySelectorAll('input[type=file][name]').forEach(input=>{input.value='';input.dispatchEvent(new Event('change',{bubbles:true}))});results.hidden=true;window.scrollTo({top:0,behavior:'smooth'})};
document.querySelectorAll('.tab').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===btn));document.querySelectorAll('.tab-content').forEach(x=>x.hidden=x.id!==btn.dataset.tab)});
document.querySelector('#search').addEventListener('input',renderClauses);
function render(){const s=data.summary;document.querySelector('#cards').innerHTML=[['条款总数',s.total,''],['四处判定一致',s.same,'good'],['判定冲突',s.verdict_diff+s.internal_conflict,'bad'],['缺失或未完整核对',s.unknown+s.missing_left+s.missing_right,'warn']].map(x=>`<div class="summary-card ${x[2]}"><span>${x[0]}</span><strong>${x[1]}</strong></div>`).join('');document.querySelector('#reportInfo').textContent=`${data.reportTypeLabel} · TRF 与 TDS 汇总表一致 ${data.clauses.filter(r=>r.crossStatus==='same').length} 条。${(data.warnings||[]).join(' ')}`;renderFilters();renderClauses();renderParameters()}
const labels={all:'全部',same:'四处一致',verdict_diff:'TRF / TDS 不一致',unknown:'缺项待核对',internal_conflict:'内部判定冲突',missing_left:'仅文件 B',missing_right:'仅文件 A'};
function renderFilters(){const f=document.querySelector('#filters');f.innerHTML=Object.entries(labels).map(([k,v])=>`<button class="filter ${k===activeFilter?'active':''}" data-filter="${k}">${v}</button>`).join('');f.querySelectorAll('button').forEach(b=>b.onclick=()=>{activeFilter=b.dataset.filter;renderFilters();renderClauses()})}
function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderClauses(){if(!data)return;const q=document.querySelector('#search').value.trim().toLowerCase();const rows=data.clauses.filter(r=>(activeFilter==='all'||r.status===activeFilter)&&(!q||`${r.id} ${(r.left?.verdicts||[]).join(' ')} ${(r.right?.verdicts||[]).join(' ')}`.toLowerCase().includes(q)));document.querySelector('#clauseList').innerHTML=rows.length?`<div class="table-wrap"><table class="verdict-matrix"><thead><tr><th>条款编号</th><th>TRF 判定</th><th>TDS 正文右上角</th><th>TDS Verdict is</th><th>TDS 汇总 Result</th><th>TDS 三处核对</th><th>TRF ↔ TDS 汇总</th><th>综合结果</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.id)}${redDetails(r.right)}</td><td>${sourceCell(r.left,'table')}</td><td>${sourceCell(r.right,'header')}</td><td>${sourceCell(r.right,'observation')}</td><td>${sourceCell(r.right,'table')}</td><td>${({same:'三处一致',conflict:'不一致',incomplete:'未完整核对'})[r.tdsStatus]}</td><td>${({same:'一致',different:'不一致',unknown:'未完整核对'})[r.crossStatus]}</td><td class="status ${r.status}">${labels[r.status]}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">没有符合条件的条款</p>'}
function sourceCell(item,key){if(item?.assessments)return redSourceCell(item,key);if(!item)return '<span class="empty">条款缺失</span>';const source=item.sources?.[key];if(!source?.values.length)return `<span class="empty">${source?.present?'未填写 / 未识别':'未找到该位置'}</span>`;return `${source.values.map(v=>`<span class="verdict ${v==='PC'?'conditional':''}">${esc(v)}</span>`).join(' / ')}<details class="source-detail"><summary>来源</summary>${source.evidence.map(e=>`<div>${esc(e.location)} · ${esc(e.method)}<br>原值：${esc(e.raw)}</div>`).join('')}</details>`}
function verdictCell(item){if(!item)return '<span class="empty">条款缺失</span>';if(item.conflict)return `<span class="status verdict_diff">${item.verdicts.map(esc).join(' / ')}（文件内冲突）</span>`;return item.verdict?`<span class="verdict">${esc(item.verdict)}</span>`:'<span class="empty">未提取到判定</span>'}
function side(name,item){return `<div class="doc-side"><h4>${esc(name)}</h4>${item?`<p>${esc(item.text)||'<span class="empty">未提取到正文</span>'}</p>${item.verdict?`<span class="verdict">结论 ${esc(item.verdict)}</span>`:''}`:'<p class="empty">该文件中未找到此条款</p>'}</div>`}
function renderParameters(){const names=data.files.map(x=>x.name);document.querySelector('#parameterHead').innerHTML=`<tr><th>参数项</th>${names.map(n=>`<th>${esc(n)}</th>`).join('')}</tr>`;document.querySelector('#parameterBody').innerHTML=data.parameters.map(r=>`<tr class="${r.consistent?'':'inconsistent'}"><td>${esc(r.label)}</td>${r.values.map(v=>`<td>${v?esc(v):'<span class="empty">未提取</span>'}</td>`).join('')}</tr>`).join('')}

function redDetails(item){if(!item?.assessments)return '';return `<details class="source-detail"><summary>C / FC / FS 子项明细</summary><table><thead><tr><th>子项</th><th>评估</th><th>正文</th><th>Verdict is</th><th>汇总</th></tr></thead><tbody>${item.assessments.map(a=>`<tr><td>${esc(a.id)}</td><td>${esc(a.dimension)}</td>${['header','observation','table'].map(k=>`<td>${a.sources[k].values.map(esc).join(' / ')||'未识别'}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;}

function redSourceCell(item,key){
 const parts=item.assessments.map(a=>{const s=a.sources[key];return `<div><strong>${esc(a.id)} / ${esc(a.dimension)}${s.labelAlias?'（原标签 '+esc(s.labelAlias)+'）':''}:</strong> ${s.values.map(v=>esc(v==='NONE'?'None':v)).join(' / ')||'<span class="empty">未填写 / 未识别</span>'}</div>`}).join('');
 const unknown=key==='header'?(item.unrecognizedHeaders||[]):[];
 const warnings=unknown.map(e=>`<div class="empty">原文：${esc(e.raw)}（标签待核对）</div>`).join('');
 const evidence=item.sources[key].evidence.concat(unknown);
 return parts+warnings+(evidence.length?`<details class="source-detail"><summary>来源</summary>${evidence.map(e=>`<div>${esc(e.location)} · ${esc(e.method)}<br>原值：${esc(e.raw)}</div>`).join('')}</details>`:'');
}
