const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/?v=9.2');await page.locator('[data-tool=generate]').click();
  assert.equal(await page.locator('[data-yaml-key=Client]').inputValue(),'');
  await page.locator('#generateYaml').setInputFiles(process.argv[2]);
  await page.waitForFunction(()=>document.querySelector('[data-yaml-key=Project_No]')&&!document.getElementById('generateFields').disabled);
  await page.locator('[data-yaml-key=Client_No]').fill('001234');
  await page.locator('[data-yaml-key=Client]').fill('Example "Quoted" & Company');
  await page.locator('[data-yaml-key=Samples]').fill('SAMPLE-A\nSAMPLE-B');
  const data=await page.evaluate(async()=>await (await fetch('/api/automatic-word/form',{method:'POST',body:document.getElementById('generateEditor').value})).json());
  assert.equal(data.WriteParameters.Client.Client_No,'001234');assert.equal(data.WriteParameters.Client.Client,'Example "Quoted" & Company');assert.deepEqual(data.WriteParameters.Product.Samples,['SAMPLE-A','SAMPLE-B']);
  await page.locator('#generateInspect').click();await page.waitForFunction(()=>!document.getElementById('generateRun').disabled);
  assert.equal(await page.locator('#generateConfirm').count(),0);await page.locator('[data-yaml-key=Project_No]').fill('TEST-EDIT');
  assert(await page.locator('#generateRun').isDisabled());
  await page.locator('#generateEditor').fill('WriteParameters:\n  Other:\n    Custom: "kept"\n');
  assert(await page.locator('[data-yaml-key=Project_No]').isDisabled());await page.locator('#generateFormSync').click();
  await page.locator('[data-yaml-key=Custom]').waitFor();assert.equal(await page.locator('[data-yaml-key=Custom]').inputValue(),'kept');
  await page.locator('#generateRemove').click();assert.equal(await page.locator('[data-yaml-key=Client]').inputValue(),'');
  assert.deepEqual(errors,[]);console.log('PASS: actual sample import, form sync, quoting, leading zero, list, stale confirmation, unknown field, clearing');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
