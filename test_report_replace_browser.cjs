// Usage: NODE_PATH=<playwright location> node test_report_replace_browser.cjs <url> <docx> ...
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const [url, ...files] = process.argv.slice(2);
  assert(url && files.length, 'Supply test URL and 1–3 sample DOCX paths');
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.locator('[data-tool="replace"]').click();
    assert(await page.locator('#compareTool').isHidden());
    await page.locator('#replaceFiles').setInputFiles(files);
    for (const [name,value] of Object.entries({project:'874902599999',name:'EXAMPLE CERTIFICATE HOLDER INC.',address:'100 Example Road, Example City, USA',client_no:'099999'})) {
      await page.locator(`#replaceForm [name="${name}"]`).fill(value);
    }
    await page.locator('#replaceForm button[type=submit]').click();
    await page.locator('#replacePreview').waitFor({state:'visible',timeout:30000});
    assert.equal(await page.locator('#replacePreview table').count(),files.length);
    await page.locator('#replaceConfirm').check();
    await page.locator('#replaceGenerate').click();
    await page.locator('#replaceDownload').waitFor({state:'visible',timeout:30000});
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#replaceDownload').click();
    const download = await downloadPromise;
    assert.equal(await download.failure(),null);
    assert.equal(download.suggestedFilename(),'updated-reports.zip');
    await page.locator('#replaceForm [name=project]').fill('874902588888');
    assert(await page.locator('#replaceDownload').isHidden());
    assert(await page.locator('#replacePreview').isHidden());
    await page.locator('#replaceFileList button').first().click();
    assert.equal(await page.locator('#replaceFileList li').count(),files.length-1);
    await page.locator('[data-tool=cyclonedx]').click();
    assert(await page.locator('#replaceTool').isHidden());
    assert(await page.locator('#cyclonedxTool').isVisible());
    await page.locator('[data-tool=compare]').click();
    assert(await page.locator('#compareTool').isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS: preview, confirmation, batch ZIP download, invalidation, removal, and three-tool navigation');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
