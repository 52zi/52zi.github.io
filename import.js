// 表格只在当前对话框中存在。确认之前不触碰草稿和校音记录。
const TableImport = (() => {
  const $ = id => document.getElementById(id);
  let loading;
  function excelReader() {
    if (!loading) loading = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = 'vendor/read-excel-file.min.js?v=9.3.29';
      script.onload = () => resolve(window.readXlsxFile);
      script.onerror = () => { loading = null; script.remove(); reject(new Error('xlsx')); };
      document.head.append(script);
    });
    return loading;
  }
  function delimited(text,sep) {
    const rows = [];
    let row = [], value = '', quoted = false;
    for (let i=0;i<text.length;i++) {
      const c = text[i];
      if (c === '"' && quoted && text[i+1] === '"') { value += '"'; i++; }
      else if (c === '"' && (quoted || !value)) quoted = !quoted;
      else if (!quoted && (c === sep || c === '\n')) {
        row.push(value);
        value = '';
        if (c === '\n') { rows.push(row); row = []; }
      } else value += c;
    }
    if (quoted) throw new Error('csv');
    if (value || row.length) rows.push([...row,value]);
    return rows;
  }
  async function read(file) {
    if (file.size>2*1024*1024 || !file.size) throw new Error('size');
    if (/\.xlsx$/i.test(file.name)) {
      const reader = await excelReader();
      return reader(file,{worker:false});
    }
    if (!/\.(csv|tsv)$/i.test(file.name)) throw new Error('format');
    const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    return [{sheet:file.name,data:delimited(text.replace(/\r\n?/g,'\n'),/\.tsv$/i.test(file.name) ? '\t' : ',')}];
  }
  const asText = value => value instanceof Date ? value.toISOString().slice(0,10) : String(value ?? '').trim();
  function init(source,commit) {
    const dialog = $('importDialog'), form = $('importForm');
    const file = $('importFile'), sheet = $('importSheet'), column = $('importColumn');
    const submit = form.querySelector('[type=submit]');
    let sheets = [], version = 0;
    function status(message,warning=false) {
      $('importStatus').textContent = message;
      $('importStatus').classList.toggle('warning',warning);
    }
    function preview() {
      const rows = sheets[sheet.selectedIndex].data.slice(Number($('skipHeader').checked));
      let values = rows.map(r => asText(r[column.selectedIndex])).filter(Boolean);
      if ($('uniqueRows').checked) values = [...new Set(values)];
      const lines = values.join('\n').replace(/\r\n?/g,'\n');
      const result = $('appendRows').checked && source.value ? source.value+'\n'+lines : lines;
      submit.disabled = !lines || result.length > source.maxLength;
      $('importPreview').value = result;
      const summary = t('{n} 条 · {count} / {max}',{n:values.length,count:result.length,max:source.maxLength});
      status(summary+(result.length>source.maxLength ? t('，请分批导入。') : ''),submit.disabled);
    }
    function chooseSheet() {
      const rows = sheets[sheet.selectedIndex].data;
      const width = rows.reduce((n,r)=>Math.max(n,r.length),0);
      column.replaceChildren(...Array.from({length:width},(_,i) => new Option(`${i+1} · ${asText(rows[0][i]).slice(0,36)}`,i)));
      preview();
    }
    $('importBtn').onclick = () => dialog.showModal();
    $('cancelImport').onclick = () => dialog.close();
    dialog.onclose = () => {
      version++;
      sheets = [];
      form.reset();
      column.replaceChildren();
      sheet.replaceChildren();
      $('importChoices').hidden = submit.disabled = true;
      status('');
    };
    file.onchange = async () => {
      const request = ++version;
      $('importChoices').hidden = submit.disabled = true;
      if (!file.files.length) return status('');
      status('…');
      try {
        const result = await read(file.files[0]);
        if (version !== request || !dialog.open) return;
        sheets = result.filter(item => item.data.length);
        if (!sheets.length) throw new Error('empty');
        sheet.replaceChildren(...sheets.map(({sheet},i)=>new Option(sheet,i)));
        chooseSheet();
        $('importChoices').hidden = false;
      } catch {
        if (version === request) status(t('无法读取，请检查格式、大小和内容。'),true);
      }
    };
    sheet.onchange = chooseSheet;
    for (const el of [column,$('uniqueRows'),$('skipHeader'),$('appendRows')]) el.onchange = preview;
    form.onsubmit = e => {
      e.preventDefault();
      if (submit.disabled) return;
      source.value = $('importPreview').value;
      commit();
      dialog.close();
    };
  }
  return {init};
})();
