(() => {
  const $ = id => document.getElementById(id);
  const form = $('replaceForm'), controls = $('replaceControls');
  const labels = {project:'项目号', name:'持证人名称', address:'持证人地址', client_no:'Client No.'};
  let files = [], preview = null, downloadUrl = null;
  const values = () => Object.fromEntries(Object.keys(labels).map(k => [k, form.elements[k].value.trim()]));
  function invalidate() {
    preview = null;
    ['replacePreview','replaceConfirmRow','replaceGenerate','replaceDownload'].forEach(id => $(id).hidden = true);
    $('replaceConfirm').checked = false;
    $('replaceGenerate').disabled = true;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
  }
  function showError(message) { $('replaceError').textContent = message; $('replaceError').hidden = false; }
  function renderFiles() {
    $('replaceFileList').replaceChildren();
    files.forEach((file, i) => {
      const li = document.createElement('li'), remove = document.createElement('button');
      li.append(document.createTextNode(file.name + ' '));
      remove.type = 'button'; remove.className = 'ghost'; remove.textContent = '移除';
      remove.addEventListener('click', () => { files.splice(i, 1); invalidate(); renderFiles(); });
      li.append(remove); $('replaceFileList').append(li);
    });
  }
  $('replaceFiles').addEventListener('change', event => {
    invalidate(); files = [...event.target.files]; renderFiles(); event.target.value = '';
  });
  Object.keys(labels).forEach(k => form.elements[k].addEventListener('input', invalidate));
  $('replaceConfirm').addEventListener('change', () => $('replaceGenerate').disabled = !$('replaceConfirm').checked);
  async function request(action) {
    if (!files.length || files.length > 3) throw new Error('请选择 1–3 份 DOCX 模板');
    if (files.some(f => !f.name.toLowerCase().endsWith('.docx'))) throw new Error('仅支持 DOCX 文件');
    if (files.reduce((n, f) => n + f.size, 0) > 119 * 1024 * 1024) throw new Error('上传文件总大小不能超过 119 MB');
    const body = new FormData(); files.forEach(f => body.append('documents', f));
    if (action === 'generate') {
      body.append('values', JSON.stringify(values()));
      body.append('hashes', JSON.stringify(preview.map(d => d.sha256)));
      body.append('confirmed', String($('replaceConfirm').checked));
    }
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 120000);
    try {
      const response = await fetch('/api/report-replace/' + action, {method:'POST', body, signal:controller.signal});
      if (!response.ok) {
        let message = '处理失败，请检查服务器及上传大小限制';
        try { message = (await response.json()).error || message; } catch (_) {}
        throw new Error(message);
      }
      return action === 'inspect' ? await response.json() : await response.blob();
    } finally { clearTimeout(timer); }
  }
  async function busy(fn) {
    controls.disabled = true; $('replaceProgress').hidden = false; $('replaceError').hidden = true;
    try { await fn(); } catch (error) { showError(error.name === 'AbortError' ? '处理超时，请重试或减少上传文件' : error.message); }
    finally { controls.disabled = false; $('replaceProgress').hidden = true; }
  }
  form.addEventListener('submit', event => {
    event.preventDefault(); invalidate();
    busy(async () => {
      const result = await request('inspect'); preview = result.documents;
      const next = values();
      $('replacePreview').innerHTML = preview.map(doc => `<h3>${esc(doc.filename)}</h3><div class="table-wrap"><table><thead><tr><th>字段</th><th>原值</th><th>新值</th><th>识别处数</th></tr></thead><tbody>${Object.entries(labels).map(([key,label]) => `<tr><td>${label}</td><td>${esc(doc.fields[key] ?? '未找到，不修改')}</td><td>${doc.fields[key] == null ? '保持原样' : esc(next[key])}</td><td>${doc.counts[key]}${doc.fields[key] === next[key] ? '（值相同，不修改）' : ''}</td></tr>`).join('')}</tbody></table></div><p>${esc(doc.scope)}</p>`).join('');
      ['replacePreview','replaceConfirmRow','replaceGenerate'].forEach(id => $(id).hidden = false);
    });
  });
  $('replaceGenerate').addEventListener('click', () => {
    if (!preview || !$('replaceConfirm').checked || !form.reportValidity()) return;
    busy(async () => {
      const blob = await request('generate');
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = URL.createObjectURL(blob);
      $('replaceDownload').href = downloadUrl; $('replaceDownload').download = 'updated-reports.zip';
      $('replaceDownload').hidden = false;
    });
  });
})();
