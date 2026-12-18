const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage();const sent=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/automatic-word/*',async route=>{
   sent.push({body:route.request().postData(),url:route.request().url()});
   if(route.request().url().endsWith('/inspect'))await route.fulfill({json:{project:'EDITED',standard:'PSTI',source:'test',signatures:{},photos:[]}});
   else await route.fulfill({contentType:'application/zip',body:Buffer.from('test download')});
  });
  await page.goto(process.argv[2]||'http://127.0.0.1:8765/?v=9.1');
  await page.locator('[data-tool=generate]').click();
  await page.locator('#generateYaml').setInputFiles({name:'test.yaml',mimeType:'application/yaml',buffer:Buffer.from('Project_No: ORIGINAL\n# 中文注释\n')});
  await page.waitForFunction(()=>document.getElementById('generateEditor').value.includes('ORIGINAL'));
  const revised='Project_No: EDITED\n# 修改后的中文注释\n';
  await page.locator('#generateEditor').fill(revised);
  await page.locator('#generateInspect').click();
  await page.waitForFunction(()=>!document.getElementById('generateRun').disabled);
  assert.equal(sent[0].body,revised);
  assert.equal(await page.locator('#generateConfirm').count(),0);
  await page.locator('#generateRun').click();
  await page.locator('#generateDownload').waitFor({state:'visible'});
  assert.equal(sent[1].body,revised);
  await page.locator('#generateEditor').fill(revised+'More: value\n');
  assert(await page.locator('#generateDownload').isHidden());
  assert(await page.locator('#generateRun').isDisabled());
  assert.equal(await page.locator('#generatePreview').textContent(),'');
  await page.locator('#generateRemove').click();
  assert.equal(await page.locator('#generateEditor').inputValue(),'');
  await page.locator('#generateEditor').fill(revised);
  await page.locator('#generateInspect').click();
  await page.waitForFunction(()=>!document.getElementById('generateRun').disabled);
  assert.equal(sent[2].body,revised);
  assert.deepEqual(errors,[]);
  console.log('PASS: import, edit, exact UTF-8 payload, generation, invalidation, removal, direct paste');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
