"""离线公式、文档隔离和实际 A4 分页。"""
import os
from pathlib import Path

import fitz
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    page = browser.new_page(offline=True)
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto((root / 'editor.html').as_uri())
    page.fill('.finder input', 'latex')
    page.press('.finder input', 'Enter')
    page.wait_for_url('**/markdown.html*')
    assert page.locator('#paper .katex').count() == 9
    assert page.locator('#paper svg').first.evaluate('e=>getComputedStyle(e).fill!=="none"')
    doc = r'''# Worksheet

$x_1$ and \(x_2\) and \$5 and $20 or $30. `$x$`

\[
\frac{1}{2}
- \sqrt{2}
\]

```
$$not math$$
```

<!-- pagebreak -->

# Answers

$$x^2$$'''
    page.set_input_files('#file',dict(name='test.md',mimeType='text/markdown',buffer=doc.encode()))
    page.wait_for_selector('.cut',state='attached')
    assert page.locator('.katex').count() == 4
    assert page.locator('.katex-display').count() == 2
    assert '$20 or $30' in page.inner_text('#paper')
    page.click('#themeToggle')
    page.set_viewport_size({'width':320,'height':740})
    for lang in ['en','zh-TW','fr','es','ja','ko','vi','zh-CN']:
        page.select_option('#language',lang)
        assert page.input_value('#source') == doc
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), lang
    assert page.eval_on_selector('#paper','e=>getComputedStyle(e).backgroundColor') == 'rgb(255, 255, 255)'
    if os.getenv('LEARN_SHOTS'):
        page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'md-phone.png',full_page=True)
    page.evaluate('document.fonts.ready')
    with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
        assert len(pdf)==2 and abs(pdf[0].rect.width-595)<2
        assert 'Worksheet' in pdf[0].get_text() and 'Answers' in pdf[1].get_text()
        assert all('Markdown' not in p.get_text() and 'pagebreak' not in p.get_text() for p in pdf)
    page.fill('#source', r'''$\badcmd$ $x$ ![alt](https://example.org/image)

<img src="https://example.org/x" onerror="alert(1)">

$\includegraphics{https://example.org/y}$''')
    assert page.is_visible('.invalid') and page.is_visible('.katex')
    assert not page.locator('#paper img').count()
    page.fill('#source', '$$'+'x+'*90+'y$$')
    page.wait_for_function('paper.scrollWidth<=paper.clientWidth+1')
    # 按实际标题跳转，代码中的伪标题不入大纲。
    page.fill('#source', '# A\n\n```\n# ignored\n```\n\n## B\n\n甲\n乙')
    assert page.locator('#outlineMD option').count()==3
    page.select_option('#outlineMD','1')
    page.eval_on_selector('#source','e=>e.setSelectionRange(e.value.length-3,e.value.length)')
    page.click('[data-icon=list-ordered]')
    assert page.input_value('#source').endswith('1. 甲\n2. 乙')
    page.fill('#source',r'$\frac12$ and $\frac34$ and $\frac56$')
    page.press('#source','Control+f')
    page.fill('#queryMD',r'\frac')
    page.press('#queryMD','Enter')
    assert page.inner_text('#matchesMD')=='2/3'
    assert page.inner_text('#matchContext mark')==r'\frac' and '34' in page.inner_text('#matchContext')
    page.fill('#changeMD',r'\dfrac')
    page.click('#oneMD')
    assert page.input_value('#source')==r'$\frac12$ and $\dfrac34$ and $\frac56$'
    page.fill('#changeMD','$&')
    page.once('dialog',lambda d:d.dismiss())
    page.click('#allMD')
    assert '$&' not in page.input_value('#source')
    page.once('dialog',lambda d:d.accept())
    page.click('#allMD')
    assert page.input_value('#source').count('$&')==2
    assert page.is_disabled('#allMD')
    assert page.evaluate('Array.from(document.querySelectorAll(".mdTools img")).every(i=>i.naturalWidth>0)')
    # 普通版独立入口，下载后离线重开，检查同名标题和公式原文。
    page.set_viewport_size({'width':1280,'height':800})
    page.goto((root/'editor.html').as_uri())
    page.fill('.finder input','普通')
    page.click('[data-tool=markdown-editor]')
    page.wait_for_url('**/markdown-editor.html*')
    assert page.evaluate("!window.katex && !performance.getEntriesByType('resource').some(r=>r.name.includes('/katex/'))")
    assert not page.locator('#inline,#display').count()
    if os.getenv('LEARN_SHOTS'):
        page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'plain.png')
    page.set_viewport_size({'width':320,'height':800})
    for lang in ['en','zh-TW','fr','es','ja','ko','vi','zh-CN']:
        page.select_option('#language',lang)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), lang
    if os.getenv('LEARN_SHOTS'):
        page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'plain-mobile.png',full_page=True)
    page.set_viewport_size({'width':1280,'height':800})
    page.fill('#source','Long paragraph\n\n'*120)
    page.eval_on_selector('#source','e=>e.scrollTop=e.scrollHeight')
    page.wait_for_function('()=>{const e=paper.parentElement;return e.scrollTop>0 && e.scrollTop+e.clientHeight>=e.scrollHeight-1}')
    text = '# Notes\n\n## Entry\n\n$x^2$\n\n<!-- pagebreak -->\n\n## Entry\n\n<script>alert(1)</script>'
    page.fill('#source',text)
    page.check('#tocMD')
    assert page.input_value('#source')==text and '$x^2$' in page.inner_text('#paper')
    assert page.locator('.contentsMD a').count()==3
    with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
        assert len(pdf)==2 and '$x^2$' in pdf[0].get_text()
    with page.expect_download() as download:
        page.click('#exportHTML')
    output = download.value.path().read_text('utf8')
    page.goto('about:blank')
    page.set_content(output)
    assert not page.locator('script,textarea,button').count()
    assert page.locator('.contentsMD a').last.get_attribute('href')=='#section-3'
    assert page.inner_text('#section-3')=='Entry'
    # 两个入口共用的排版设置，屏幕缩放不能改变印刷尺寸。
    for name in ['markdown-editor.html','markdown.html']:
        page.goto((root/name).as_uri())
        assert not page.is_checked('#draftMD')
        page.set_viewport_size({'width':320,'height':740})
        page.click('#moreMD')
        for lang in ['en','zh-TW','fr','es','ja','ko','vi','zh-CN']:
            page.select_option('#language',lang)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), lang
            page.click('#layoutMD')
            page.select_option('#formatMD','custom')
            assert page.eval_on_selector('#pageMD','d=>d.scrollWidth<=d.clientWidth'),lang
            if os.getenv('LEARN_SHOTS') and lang=='zh-CN':
                page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'paper-mobile.png')
            page.click('#cancelMD')
        page.set_viewport_size({'width':1280,'height':820})
        page.fill('#source','First\n\n<!-- pagebreak -->\n\nLast')
        page.select_option('#zoomMD','150%')
        for fmt,w,h in [('A5',210,148),('Letter',279.4,215.9),('custom',180,130)]:
            page.click('#layoutMD')
            page.select_option('#formatMD',fmt)
            page.select_option('#dirMD','l')
            if fmt=='custom':
                page.fill('#widthMD','180')
                page.fill('#heightMD','130')
            page.fill('#horizontalMD','12')
            page.check('#pagesMD')
            page.check('#bwMD')
            page.click('#pageMD .btn')
            with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
                assert len(pdf)==2
                assert abs(pdf[0].rect.width-w*72/25.4)<2 and abs(pdf[0].rect.height-h*72/25.4)<2, pdf[0].rect
                assert '2 / 2' in pdf[1].get_text() and 'Last' in pdf[1].get_text(),pdf[1].get_text()
                assert abs(pdf[0].search_for('First')[0].x0-12*72/25.4)<2
        page.select_option('#zoomMD','fit')
        sample='''- [ ] TODO
- [x] DONE

==Important== ++line++ H~2~O x^2^ [^a]

[^a]: reference

```js
const a = 1;
// - [ ] TODO
```

```mermaid
flowchart LR
A[甲] --> B[乙]
A --> C[<img src=x>]
```'''
        page.fill('#source',sample)
        for selector in ['mark','ins','sub','sup','.footnotes','.hljs-keyword','.flowMD']:
            assert page.locator('#paper '+selector).count(),selector
        assert page.locator('#paper input').count()==2 and not page.locator('#paper img').count()
        page.locator('#paper input').first.click()
        assert page.input_value('#source')==sample.replace('[ ]','[x]',1)
        page.click('#undoMD')
        assert page.input_value('#source')==sample
        page.click('#redoMD')
        assert page.locator('#paper input').first.is_checked()
        page.check('#draftMD')
        page.reload()
        assert page.input_value('#source')==sample.replace('[ ]','[x]',1)
        assert page.is_checked('#draftMD') and page.input_value('#formatMD')=='custom'
        if os.getenv('LEARN_SHOTS'):
            page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'extras.png')
        if name=='markdown-editor.html':
            with page.expect_download() as download:
                page.click('#exportHTML')
            html=download.value.path().read_text('utf8')
            assert '180mm 130mm' in html and '☑' in html and '<script' not in html and '<img' not in html
        # 每个入口独立保存纸张设置，分别清理后再比较默认 A4 打印。
        page.click('#moreMD')
        page.uncheck('#draftMD')
        page.reload()
        assert page.input_value('#formatMD')=='A4'
    assert page.locator('#paper .katex').count()==9
    # 编辑第二张表，不影响源码里的代码示例、第一张表和表后正文。
    table_pages=[]
    for name in ['markdown-editor.html','markdown.html']:
        page.goto((root/name).as_uri())
        page.set_viewport_size({'width':1280,'height':820})
        prefix='```\nA | B\n---|---\n```\n\nA | B\n---|---\n1 | 2\n\n'
        original=prefix+r'''| Topic | Value |
| :--- | ---: |
| A\|B | $x^2$ |

After'''
        page.fill('#source',original)
        page.click('#paper table:last-of-type td:nth-child(2)')
        assert page.input_value('#tableMD input:focus')=='$x^2$'
        page.click('#addColMD')
        page.fill('#tableMD input:focus','C|D')
        page.click('[data-align=center]')
        page.click('#addRowMD')
        page.click('#delRowMD')
        if os.getenv('LEARN_SHOTS'):
            page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'md-table.png')
        page.click('#tableMD .btn')
        updated=page.input_value('#source')
        assert updated.startswith(prefix) and updated.endswith('\n\nAfter') and r'A\|B | $x^2$ | C\|D' in updated,updated
        assert page.eval_on_selector('#paper table:last-of-type td:last-child','el=>el.style.textAlign')=='center'
        page.click('#undoMD')
        assert page.input_value('#source')==original
        page.set_viewport_size({'width':320,'height':740})
        page.click('#paper table:last-of-type td:first-child')
        page.click('#delColMD')
        page.click('#cancelTableMD')
        assert page.input_value('#source')==original
        page.fill('#source','')
        for lang in ['en','zh-TW','fr','es','ja','ko','vi','zh-CN']:
            page.select_option('#language',lang)
            page.click('[data-icon=table]')
            assert page.eval_on_selector('#tableMD','d=>d.scrollWidth<=d.clientWidth'),lang
            if lang!='zh-CN':page.click('#cancelTableMD')
        page.eval_on_selector('#tableMD input:focus',r'''el=>{
          const data=new DataTransfer();data.setData('text/plain','A\tB\tC\r\nD\tE\tF\r\n');
          el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
        }''')
        if os.getenv('LEARN_SHOTS'):
            page.screenshot(path=Path(os.environ['LEARN_SHOTS'])/'md-table-phone.png')
        page.click('#tableMD .btn')
        assert page.inner_text('#paper td:last-child')=='F'
        # PDF 文本层逐页核对表头与数据顺序。
        page.fill('#source','RowID | Value\n---|---\n'+''.join(f'ID{i:03} | Test\n' for i in range(120)))
        with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
            assert len(pdf)>1 and all('RowID' in p.get_text() for p in pdf)
            assert all(abs(p.rect.width-595.28)<2 and abs(p.rect.height-841.89)<2 for p in pdf)
            table_pages.append(len(pdf))
            assert [word for p in pdf for word in p.get_text().split() if word.startswith('ID')]==[f'ID{i:03}' for i in range(120)]
            print(name,len(pdf),'pages, 120 table rows')
    assert table_pages[0]==table_pages[1],table_pages
    # 同一原稿四版输出：教师注释不能借目录、脚注或导出 HTML 泄漏。
    page.set_viewport_size({'width':1280,'height':820})
    for name in ['markdown-editor.html','markdown.html']:
        page.goto((root/name).as_uri())
        page.select_option('#language','zh-CN')
        page.fill('#source','')
        page.click('[data-icon=table]')
        def paste(data):
            page.eval_on_selector('#tableMD input:focus','''(el,text)=>{
              const data=new DataTransfer();data.setData('text/plain',text);
              el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
            }''',data)
        text='Name\tNote\tID\r\nLee\t"one\r\ntwo ""ok"" | $x$"\t\r\n'
        page.once('dialog',lambda d:d.dismiss());paste(text)
        assert page.input_value('#tableMD input:focus')!='Name'
        paste('Name\tNote\nLee\t"bad\nline')
        assert page.input_value('#tableMD input:focus')!='Name'
        page.once('dialog',lambda d:d.accept());paste(text)
        page.click('#tableMD .btn')
        assert 'Lee | one two "ok" \\| $x$ |  |' in page.input_value('#source')
        page.click('#undoMD');assert page.input_value('#source')==''
        page.fill('#source',r'''`![](code.png)`

![](https://example.invalid/image.png)

$\badcommand{x}$

$\badcommand{x}$''')
        assert page.locator('#notice button').count()==(1 if name=='markdown-editor.html' else 3)
        page.click('#notice button:first-child')
        assert page.eval_on_selector('#source','s=>s.value.slice(s.selectionStart,s.selectionEnd)').startswith('![]')
        page.evaluate('()=>{window.printed=0;window.print=()=>window.printed++}')
        with page.expect_event('dialog') as prompt:
            page.once('dialog',lambda d:d.dismiss());page.click('#printDoc')
        assert prompt.value.type=='confirm'
        assert not page.evaluate('window.printed')
        if name=='markdown.html':
            page.fill('#source',r'$\badcommand{x}$ and $\badcommand{x}$')
            page.locator('#notice button').last.click()
            assert page.eval_on_selector('#source',r"s=>s.selectionStart===s.value.lastIndexOf('\\badcommand')")
        exam='''# Exam

## ChapterA

:::question 3 lines
Alpha
:::answer
SecretOne[^a]

[^a]: HiddenNote
:::analysis
## SecretTwo
:::score
SecretThree
:::end

## ChapterB

:::question 2 blank
Beta
:::answer
SecretFour
:::end'''
        page.fill('#source',exam);page.check('#tocMD')
        for mode in ['teacher','student','book','review']:
            page.select_option('#editionMD',mode)
            if mode=='review':
                page.locator('#pickerMD input').first.uncheck();page.click('#pickerMD button')
            with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
                pages=[p.get_text() for p in pdf];text=''.join(pages)
                assert 'Beta' in text and ('Alpha' in text)==(mode!='review'),text
                if mode=='teacher':
                    assert all(word in text for word in ('SecretOne','SecretTwo','SecretThree','SecretFour','HiddenNote')),text
                else:
                    assert 'Secret' not in text and 'HiddenNote' not in text,text
                    assert page.locator('.spaceMD').count()==(1 if mode=='review' else 2)
                if mode=='book':assert len(pdf)>=3 and 'Alpha' in pages[-2] and 'Beta' in pages[-1],pages
            if mode=='student' and name=='markdown-editor.html':
                with page.expect_download() as out:page.click('#exportHTML')
                assert 'Secret' not in out.value.path().read_text('utf8')
        assert page.input_value('#source')==exam
        page.select_option('#editionMD','raw')
        page.fill('#source','')
        picture={'name':'diagram.png','mimeType':'image/png','buffer':page.screenshot(clip={'x':0,'y':0,'width':64,'height':64})}
        page.set_input_files('#uploadMD',picture)
        page.wait_for_function('()=>paper.querySelector("img")?.naturalWidth===64')
        page.click('#paper img');page.fill('#photoMD input','40');page.click('#photoMD [value=ok]')
        page.wait_for_function('()=>paper.querySelector("img")?.style.width==="40%"')
        page.click('#paper img')
        with page.expect_file_chooser() as chooser:page.click('#photoMD [value=replace]')
        picture['buffer']=page.screenshot(clip={'x':0,'y':0,'width':90,'height':64})
        chooser.value.set_files(picture)
        page.wait_for_function('()=>paper.querySelector("img")?.naturalWidth===90')
        page.click('#paper img');page.click('#photoMD [value=remove]')
        page.wait_for_function('()=>!paper.querySelector("img")')
        assert not page.input_value('#source')
        page.fill('#source','姓名|'+'|'.join('科目'+str(i) for i in range(16))+'\n'+'|'.join(['---']*17)+'\nAlice|'+'|'.join(str(i) for i in range(16)))
        page.click('#layoutMD');page.check('#splitMD');page.fill('#headerMD','TestSheet');page.click('#pageMD .btn')
        parts=page.locator('.continuationMD').count()
        assert parts>=2
        with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
            text=''.join(p.get_text() for p in pdf)
            assert text.count('Alice')==parts and 'TestSheet' in text,text
        page.set_viewport_size({'width':320,'height':720})
        page.click('#viewMD');assert not page.is_visible('#source') and page.is_visible('#paper')
        page.click('#viewMD');assert page.is_visible('#source') and not page.is_visible('#paper')
        page.set_viewport_size({'width':1280,'height':820})
        page.fill('#source','# Draft')
        with page.expect_download() as saved:page.click('#save')
        assert saved.value.suggested_filename=='Draft.md'
        page.evaluate('''()=>{window.print=()=>window.snapshot=paper.textContent;
            source.value='# Newest';source.dispatchEvent(new Event('input'));printDoc.click()}''')
        page.wait_for_function('()=>window.snapshot?.includes("Newest")')
        page.fill('#source','# Draft')
        page.click('#moreMD');page.check('#localMD');page.reload()
        assert page.input_value('#source')=='# Draft'
        page.click('#moreMD');page.uncheck('#localMD');page.reload()
        assert page.input_value('#source')!='# Draft'
        page.evaluate('()=>{Storage.prototype.setItem=()=>{throw Error("quota")}}')
        page.click('#moreMD');page.check('#localMD')
        assert page.inner_text('#savedMD')=='草稿存储失败'
        page.uncheck('#localMD');page.reload()
        if name=='markdown.html':
            page.fill('#source','$abc$');page.eval_on_selector('#source','s=>s.setSelectionRange(1,4)')
            page.click('#symbolsMD');page.fill('#mathMD input','分数');page.click('#mathMD button[title]')
            assert page.input_value('#source')==r'$\frac{abc}{□}$'
            page.click('#undoMD');assert page.input_value('#source')=='$abc$'
        # 同步耗时与两帧可见延迟分开记录，首段 DOM 必须复用。
        for n,distinct in [(20,False),(200,False),(200,True)]:
            times=page.eval_on_selector('#source',r'''async (s,[n,distinct])=>{
              s.value=Array.from({length:n},(_,i)=>`## 习题\n\n计算 $x^2+${distinct?i:1}$ 的值。\n\n`).join('');
              const run=()=>s.dispatchEvent(new Event('input')), frame=()=>new Promise(requestAnimationFrame);
              run();await frame();await frame();const first=paper.firstElementChild, times=[];
              for(let i=0;i<9;i++){
                s.value+='a';const t=performance.now();run();const sync=performance.now()-t;
                await frame();await frame();times.push([sync,performance.now()-t]);
                if(first!==paper.firstElementChild||paper.lastElementChild.textContent!=='a'.repeat(i+1))throw Error('stale');
              }return times;
            }''',[n,distinct])
            print(name,n,distinct,'sync / two frames (ms)',[round(sorted(v)[4],1) for v in zip(*times)])
    assert not errors, errors
    browser.close()
    print('Markdown offline, eight languages and two-page A4 PDF passed')
