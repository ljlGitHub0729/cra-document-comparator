const assert=require('node:assert/strict'),data=require('../static/applicability-data.json'),{assess}=require('../static/applicability-engine.js');
const cases=[['否','Q1-N'],['是,是','Q2-Y'],['是,否,是','Q3-Y'],['是,否,否,否','Q4-N'],['是,否,否,是,是','Q5-Y'],['是,否,否,是,否,是','Q6-Y'],['是,否,否,是,否,否','Q6-N']];
for(const [values,code] of cases){const a={};values.split(',').forEach((v,i)=>a['C'+(15+i)]=v);const r=assess('annex',a,data);assert.equal(r.code,code);assert.equal(r.active.length,values.split(',').length);}
const continueAnswers=['是','否','否','是','否'];for(let i=0;i<6;i++){const a={};for(let j=0;j<i;j++)a['C'+(15+j)]=continueAnswers[j];assert.equal(assess('annex',a,data).result,'待确认');a['C'+(15+i)]='invalid';assert.equal(assess('annex',a,data).result,'待确认');}
const base={C16:'机械（含整机/机械组合）',C17:'否',C18:'是',C19:'待确认',C20:'尚未安装'};const run=x=>assess('mr',{...base,...x},data);
assert.match(run({}).result,/适用：/);assert.match(run({C17:'是'}).result,/适用：/);assert.match(run({C17:'是'}).mr,/排除/);
assert.match(run({C18:'否',C19:'否'}).result,/未识别安全相关/);assert.match(run({C18:'否'}).result,/待确认/);
assert.match(run({C16:'仅外部系统或服务本身'}).result,/范围外/);
assert.match(run({C20:'已安装'}).result,/时间条件待确认/);
assert.match(run({C20:'已安装',C21:'2026-12-10',C22:'2026-12-11'}).result,/安装时间排除/);
assert.match(run({C20:'已安装',C21:'2026-12-11',C22:'2026-12-11'}).result,/适用：/);
assert.match(run({C20:'已安装',C21:'2026-02-30',C22:'2026-12-11'}).result,/待确认/);
console.log('Annex U branches, unknown inputs, MR independent scope, date boundaries passed');
