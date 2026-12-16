(()=>{
 const $=id=>document.getElementById('generate'+id), editor=$('Editor');
 const schema={
  Client:['客户信息','Client|客户名称','Client_No|客户代码','Client_Address|客户地址','Trade_Mark|商标名','Contact_Person|联系人','Contact_Method|联系方式','Vulnerabilities_URL|漏洞披露网站','Support_Period_URL|支持周期网站','Sale_Online|是否线上销售'],
  Date:['时间信息','Order_Start|订单日期','Receipt_Date|到样时间','MEQ_Date|MEQ 日期','Test_Start|测试开始日期','Test_Finish|测试结束日期','Now_Date|汇报日期'],
  ProjectBase:['项目基础信息','Project_No|项目号','Test_Standard|测试标准','Inner_Standard|内部标准号','Test_Lab|测试实验室','Test_Lab_Address|实验室地址','Tested_By|测试人员','Checked_By|审核人员','Approved_By|报告审批人','TC_By|TC 签证官'],
  Product:['产品基础信息','Product_Name|产品名称','Product_Type_CBW|CBW 产品品类','Model_No|主测型号','All_Model_No|所有型号','Samples|样品号（每行一个）','Product_Description|产品描述'],
  ProductDetail:['产品参数','Firmware_Version|固件版本','WiFi_Module|WiFi 模组型号','Main_PCB|主控 PCB 版本','Main_Module|主控芯片型号','OS|操作系统','Sensor|传感器','Actuator|执行器','APP_IOS|iOS APP 版本','APP_Android|Android APP 版本','Human_User_Interface|人机交互','Local_Interface|本地其他接口','Communication_Interface|通信接口','Support_Protocol|通信协议'],
  RED_Extra:['RED 额外参数','Test_Scope_d|3.3(d) 范围','Test_Scope_e|3.3(e) 范围','Test_Scope_f|3.3(f) 范围','Test_Scope|范围说明']
 };
 const labels=Object.fromEntries(Object.values(schema).flatMap(items=>items.slice(1).map(x=>x.split('|'))));
 let data={WriteParameters:{}},syncing=false,epoch=0;
 function blank(){data={WriteParameters:{}};for(const [group,items] of Object.entries(schema)){data.WriteParameters[group]={};for(const item of items.slice(1)){const key=item.split('|')[0];data.WriteParameters[group][key]=key==='Samples'?[]:'';}}}
 function emit(){
  const lines=[];for(const [key,value] of Object.entries(data)){
   if(key!=='WriteParameters'){lines.push(JSON.stringify(key)+': '+JSON.stringify(value));continue;}
   lines.push('WriteParameters:');
   for(const [group,fields] of Object.entries(value)){lines.push('  '+JSON.stringify(group)+':'+(Object.keys(fields).length?'':' {}'));for(const [name,v] of Object.entries(fields))lines.push('    '+JSON.stringify(name)+': '+JSON.stringify(v));}
  }
  syncing=true;editor.value=lines.join('\n')+'\n';editor.dispatchEvent(new Event('input'));syncing=false;
  $('FormStatus').textContent='表单已同步至 YAML；请重新检查配置。';
 }
 function render(){
  $('FieldGroups').replaceChildren();$('Fields').disabled=false;$('Fields').dataset.stale='false';
  for(const [group,fields] of Object.entries(data.WriteParameters)){
   const section=document.createElement('details');section.open=true;const title=document.createElement('summary');title.textContent=schema[group]?.[0]||group;section.append(title);
   const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;padding:16px 0';section.append(grid);
   for(const [key,value] of Object.entries(fields)){
    const label=document.createElement('label');label.textContent=(labels[key]||key)+' · '+key;
    const input=document.createElement('textarea');input.rows=2;input.style.cssText='display:block;width:100%;box-sizing:border-box';input.dataset.yamlKey=key;
    const stringList=Array.isArray(value)&&value.every(x=>typeof x==='string');
    const jsonValue=value===null||typeof value!=='string'&&!stringList;
    input.value=stringList?value.join('\n'):jsonValue?JSON.stringify(value):value;
    if(jsonValue)input.title='此字段保留原数据类型，请输入有效 JSON 值';
    input.addEventListener('input',()=>{
     try{fields[key]=stringList?(input.value?input.value.split(/\r?\n/):[]):jsonValue?JSON.parse(input.value):input.value;input.setCustomValidity('');emit();}
     catch(e){input.setCustomValidity('请输入有效 JSON 值');syncing=true;editor.dispatchEvent(new Event('input'));syncing=false;$('FormStatus').textContent=key+' 输入无效，尚未同步；请修正或从 YAML 恢复表单。';$('Inspect').disabled=true;}
     if(!$('Fields').querySelector(':invalid'))$('Inspect').disabled=false;
    });label.append(input);grid.append(label);
   }$('FieldGroups').append(section);
  }
 }
 async function sync(){
  const current=++epoch,content=editor.value;
  $('Fields').disabled=true;$('Fields').dataset.stale='true';
  try{
   const response=await fetch('/api/automatic-word/form',{method:'POST',body:content});const result=await response.json();
   if(current!==epoch||content!==editor.value)return;
   if(!response.ok)throw Error(result.error||'YAML 解析失败');data=result;render();$('Inspect').disabled=false;
   $('FormStatus').textContent='表单已加载。填写后会重新格式化 YAML（保留字段值，不保留注释）。';
  }catch(e){if(current===epoch)$('FormStatus').textContent=e.message;}
 }
 editor.addEventListener('input',()=>{if(syncing)return;++epoch;$('Fields').disabled=true;$('Fields').dataset.stale='true';$('FormStatus').textContent='YAML 已直接修改，请点击“从 YAML 更新表单”后再使用表单。';$('Inspect').disabled=false;});
 editor.addEventListener('yaml-imported',sync);
 $('FormSync').onclick=sync;
 $('Remove').addEventListener('click',()=>{++epoch;blank();render();$('FormStatus').textContent='已清空，可重新填写或导入。';});
 $('Yaml').addEventListener('change',()=>{++epoch;$('Fields').disabled=true;$('Fields').dataset.stale='true';$('FieldGroups').replaceChildren();});
 blank();render();
})();
