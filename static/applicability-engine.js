(function(root){
function assess(kind,a,data){
 if(kind==='annex'){
  const exits=[['否','Q1-N'],['是','Q2-Y'],['是','Q3-Y'],['否','Q4-N'],['是','Q5-Y']];let code,active=[];
  for(let i=0;i<6;i++){const id='C'+(15+i),v=a[id];active.push(id);if(!['是','否'].includes(v)){code='待确认 Q'+(i+1);break;}if(i===5){code=v==='是'?'Q6-Y':'Q6-N';break;}if(v===exits[i][0]){code=exits[i][1];break;}}
  return {...data.annex.branches[code],code,active,trace:active.map(id=>[data.annex.questions.find(q=>q.id===id).label,a[id]||'待确认'])};
 }
 const category=data.mr.categories[a.C16]||'待确认',safety=a.C18==='是'||a.C19==='是'?'存在':a.C18==='否'&&a.C19==='否'?'未识别':'待确认';
 const tech=category==='外部系统/服务'?'范围外：外部系统或服务本身':category==='其他产品'?'范围外：非机械评价对象':category!=='纳入对象'?'待确认：产品定位':safety==='存在'?'技术范围内':safety==='未识别'?'范围外：未识别安全相关对象':'待确认：安全影响';
 function date(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return null;const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v?v:null;}
 let timing='未用于当前结论';if(tech==='技术范围内')timing=a.C20==='尚未安装'?'新产品预评估':a.C20!=='已安装'?'待确认安装状态':date(a.C21)&&date(a.C22)?(a.C21<a.C22?'发布前已安装':'不早于发布安装'):'待确认安装/正式发布日期';
 const result=tech!=='技术范围内'?tech:timing==='发布前已安装'?'不适用：安装时间排除':['新产品预评估','不早于发布安装'].includes(timing)?'适用：纳入技术范围':'技术范围内：时间条件待确认';
 const reason=tech==='技术范围内'?(timing==='发布前已安装'?'存在安全相关对象，但命中 Scope 的发布前已安装排除。':timing==='新产品预评估'?'该机械尚未安装，存在可能影响机械安全的硬件、接口、软件或数据。':'机械评价对象存在安全相关硬件/接口或软件/数据；安装时间条件：'+timing):category==='外部系统/服务'?'Scope 排除外部系统或服务本身，机械侧接口需另行评价。':category==='其他产品'?'已选择其他独立产品，请保留分类依据。':safety==='未识别'&&category==='纳入对象'?'Q3、Q4 均为否：明确评价边界内未识别可能影响机械安全的对象。':'需进一步明确产品定位或安全影响。';
 const mr=a.C17==='是'?'MR Article 2(2) 排除：须记录具体项；50742 技术范围另行判断':category==='待确认'?'待确认产品身份':a.C16==='机械内组件/软件/机械侧接口'?'需随整机评价；不自动属于独立 MR 产品':['外部系统/服务','其他产品'].includes(category)?'所选对象未按独立 MR 产品归类；必要时重新确认身份':a.C17==='否'?'属于 MR 所列产品类别且未命中 Article 2(2) 排除':'待确认 Article 2(2) 排除条件';
 const active=['C16','C17'];if(category==='纳入对象')active.push('C18','C19');if(tech==='技术范围内'){active.push('C20');if(a.C20==='已安装')active.push('C21','C22');}
 return{result,reason,mr,active,source:'产品适用性判断!B4:B7、C26:C29',next:tech==='技术范围内'?'按边界开展风险/威胁评估；已安装机械需核实正式标准发布日期，改造或重大修改另行评估。':'补充或保留产品身份、安全影响和评价边界的分析证据。',trace:[['产品对象',category],['安全相关对象',category==='纳入对象'?safety:'未用于当前结论'],['技术范围',tech],['安装时间条件',timing]]};
}
root.ApplicabilityEngine={assess};if(typeof module!=='undefined')module.exports=root.ApplicabilityEngine;
})(globalThis);
