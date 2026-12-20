"""离线端到端检查。从仓库根目录运行：python tests/smoke.py。"""
from pathlib import Path
from io import BytesIO
from openpyxl import Workbook
from struct import unpack
from xml.etree import ElementTree
import os
import sys

import fitz
from playwright.sync_api import sync_playwright


def check_preferences(page):
    # 本地文件也要在三页之间传递偏好，刷新后不能退回链接中的旧语言。
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    requests = []
    page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
    page.goto(Path('index.html').resolve().as_uri() + '?ads=preview#sponsor')
    assert page.is_visible('#adPreview') and not page.locator('ins.adsbygoogle').count()
    # 即使系统使用深色，首次打开仍是白天模式，手动选择后再跨页沿用。
    assert page.get_attribute('html', 'data-theme') == 'light'
    page.click('#themeToggle')
    page.select_option('#language', 'en')
    page.click('.lead a[href*="type=article"]')
    page.wait_for_selector('#sheet svg')
    assert page.get_attribute('html', 'data-theme') == 'dark'
    assert page.get_attribute('.brand','title') == 'Home'
    page.fill('#source', '银行')
    page.fill('#title', '标题')
    page.fill('#plainText', 'yin2 xing2')
    page.set_viewport_size({'width':320,'height':800})
    for lang,home in [('ko','홈'),('es','Inicio'),('fr','Accueil'),('vi','Trang chủ')]:
        page.select_option('#language',lang)
        assert page.get_attribute('.brand','title') == home
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
        assert page.locator('[data-read]').last.text_content() == 'xíng'
    page.select_option('#language', 'ja')
    assert page.get_attribute('.brand','title') == 'ホーム'
    assert page.input_value('#source') == '银行' and page.input_value('#title') == '标题'
    assert page.locator('[data-read]').all_text_contents() == ['yín','xíng']
    page.fill('#plainText','yin2 xyz')
    page.select_option('#language','en')
    assert page.input_value('#plainText') == 'yin2 xyz' and page.is_disabled('#copyPy')
    assert 'Syllable 2' in page.inner_text('#copyStatus')
    assert page.locator('[data-read]').last.text_content() == 'xíng'
    # 夜间模式不能污染 PDF 和下载的图像。
    with fitz.open(stream=page.pdf(prefer_css_page_size=True), filetype='pdf') as doc:
        assert doc[0].get_pixmap().pixel(2, 2) == (255,255,255)
        assert 'Name' in doc[0].get_text()
    for fmt in ['png','svg']:
        page.click('#download')
        with page.expect_download(timeout=15000) as event:
            page.click('#'+fmt)
        data = event.value.path().read_bytes()
        if fmt == 'png':
            assert fitz.Pixmap(data).pixel(2,2)[:3] == (255,255,255)
        else:
            assert ElementTree.fromstring(data)[0].get('fill') == 'white'
    page.select_option('#language','zh-TW')
    page.click('#themeToggle')
    page.reload()
    assert page.get_attribute('.brand','title') == '返回首頁' and page.is_visible('#articleTools')
    assert page.get_attribute('html','data-theme') == 'light'
    page.click('.brand')
    page.wait_for_selector('.compact:has-text("進入編輯器")')
    page.click('footer a[href*="privacy.html"]')
    page.wait_for_selector('#language')
    assert page.inner_text('h1') == '隱私說明'
    assert not requests, requests
    assert not errors, errors


def check_practice(page):
    page.set_default_timeout(8000)
    errors, bundles = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.on('request', lambda r: bundles.append(r.url) if '/vendor/strokes.js' in r.url else None)
    page.goto(Path('index.html').resolve().as_uri())
    page.click('.allTools')
    for tool in ('copy','paragraph','strokes','names','grades','poems'):
        assert page.locator(f'#types a[href*="type={tool}"]').count() == 1
    page.click('#types a[href*="type=grades"]')
    page.wait_for_selector('#sheet svg')
    sheet = page.locator('#sheet')
    source = page.locator('#source')
    assert page.locator('#preset option').count() == 12 and '1年级' in page.input_value('#title')
    source.fill('银行 春天')
    page.fill('#plainText','yin2 xing2 chun1 tian1')
    page.select_option('#preset','4')
    assert 'dào yǐng' in page.input_value('#plainText')
    page.select_option('#preset','10')
    assert 'páng bó' in page.input_value('#plainText')
    page.select_option('#preset','11')
    assert '6年级' in page.input_value('#title') and source.input_value().startswith('凝视')
    page.select_option('#preset','0')
    assert source.input_value() == '银行 春天'
    assert sheet.locator('g').first.locator('[data-read]').all_text_contents() == ['yín','xíng']*3

    page.click('[data-variant=poems]')
    assert page.locator('#preset option').count() == 12 and '孟浩然' in page.input_value('#title')
    assert page.is_checked('#centerLines') and sheet.locator('[data-read]').count() == 20
    page.select_option('#preset','7')
    assert 'yì háng' in page.input_value('#plainText')
    page.fill('#title','默写卷')
    page.click('[data-format=pinyin]')
    assert '鹭' not in sheet.text_content() and 'lù' in sheet.text_content()
    page.click('[data-format=grid]')
    page.select_option('#study','dictate')
    assert '鹭' not in sheet.text_content() and sheet.locator('[data-read]').count() == 28
    page.select_option('#preset','0')
    assert '春眠' in source.input_value() and '春' in sheet.text_content()
    page.select_option('#preset','7')
    assert page.input_value('#title') == '默写卷' and page.input_value('#study') == 'dictate'

    page.click('[data-variant=names]')
    assert not sheet.locator('[data-read]').count()
    assert sheet.locator('g').all_text_contents()[:8] == ['林小雨'*3]*4 + ['陈一帆'*3]*4
    page.fill('#nameRows','2')
    source.fill('王行')
    page.check('#showPy')
    page.fill('#plainText','wang2 hang2')
    assert sheet.locator('[data-read="1"]').all_text_contents() == ['háng']*6
    assert page.input_value('#plainText') == 'wang2 hang2' and not bundles

    # 模拟离线包缺失和重试。重试时切走，后台加载完成不能覆盖新草稿。
    page.evaluate('''() => {
      const head = document.head;
      head.append = script => { delete head.append; script.onerror(); };
      document.querySelector('[data-variant=strokes]').click();
    }''')
    page.wait_for_selector('#retryStrokes')
    assert '山' in sheet.text_content() and page.is_enabled('#print')
    assert page.evaluate('''() => {
      document.querySelector('#retryStrokes').click();
      const blocked = document.querySelector('#download').disabled && document.querySelector('#print').disabled;
      document.querySelector('[data-variant=names]').click();
      return blocked;
    }''')
    page.wait_for_function('Practice.paths !== null')
    assert source.input_value() == '王行' and page.is_enabled('#print')
    page.click('[data-variant=strokes]')
    source.fill('木𠀀')
    page.wait_for_function('Practice.ready("木𠀀")')
    assert '𠀀' in page.inner_text('#strokeStatus') and '𠀀' in sheet.text_content()
    source.fill('木')
    assert not page.inner_text('#strokeStatus')
    # 4 笔范字 + 1、2、3、4 笔的四个步骤，只有新笔画为描红色。
    assert sheet.locator('path[transform]').count() == 14
    assert sheet.locator('path[fill="#e99791"]').count() == 4
    for fmt in ('svg','png'):
        page.click('#download')
        with page.expect_download() as event:
            page.click('#'+fmt)
        data = event.value.path().read_bytes()
        if fmt == 'svg':
            paths = ElementTree.fromstring(data).findall('.//{*}path[@transform]')
            assert len(paths) == 14 and paths[0].get('d') == paths[4].get('d')
        else:
            # A4 默认边距、页眉和注音区下，第二格内部应有浅红色第一笔。
            image = fitz.Pixmap(data)
            assert any(image.pixel(x,y)[:3] == (233,151,145)
                       for y in range(440,630,2) for x in range(400,590,2))
    source.fill('木'*7 + '想')
    page.wait_for_function('Practice.ready("木想")')
    assert page.inner_text('#pageNum') == '1 / 2'
    with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as doc:
        assert len(doc) == 2 and all('xiǎng' in p.get_text() for p in doc)
        # 只数描红的笔画，排除白底及打印引擎可能转成填充图形的格线。
        def highlighted(p):
            return sum(tuple(round(v*255) for v in d['fill']) == (233,151,145)
                       for d in p.get_drawings() if d['fill'])
        assert [highlighted(p) for p in doc] == [7*4+9,4]

    page.set_viewport_size({'width':320,'height':800})
    for lang in ['zh-CN','zh-TW','en','ja','ko','es','fr','vi']:
        page.select_option('#language',lang)
        for variant in ['names','grades','poems','strokes']:
            page.click(f'[data-variant={variant}]')
            assert page.evaluate('document.body.scrollWidth <= innerWidth')
            assert page.input_value('#title') and '{n}' not in page.input_value('#title')
    assert len(bundles) == 1 and not errors, (bundles, errors)


def check_copywork(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(8000)
    page.goto(Path('index.html').resolve().as_uri())
    page.click('.allTools')
    page.click('#types a[href*="type=copy"]')
    page.wait_for_selector('#sheet svg')
    page.evaluate('document.fonts.ready')
    rows = page.locator('#sheet g')
    assert page.input_value('#title') == '课文抄写'
    assert rows.nth(0).text_content() == rows.nth(1).text_content() and not rows.nth(2).text_content()
    page.fill('#source','银行，行走。')
    page.fill('#plainText','yin2 xing2，xing2 zou3。')
    page.click('[data-format=grid]')
    page.select_option('#study','dictate')
    assert '银' not in rows.first.text_content()
    page.click('[data-format=copy]')
    assert page.locator('#sheet [data-read="1"]').all_text_contents() == ['xíng']*2
    assert '银' in rows.first.text_content()
    page.fill('#copyCols','20')
    assert page.input_value('#copySize') == '9'
    page.select_option('#copyStyle','first')
    page.fill('#copyFirst','3')
    page.fill('#copyOpacity','35')
    page.click('[data-grid=mi]')
    page.wait_for_function('document.querySelector("#sheet g path[stroke-dasharray]") !== null')
    faded = 'text[fill-opacity="0.35"]:not([data-read])'
    assert rows.first.locator(faded).all_text_contents() == ['银','行','行']
    assert rows.nth(1).locator(faded).all_text_contents() == list('银行，行走。')
    assert page.input_value('#plainText') == 'yín xíng，xíng zǒu。'
    # 导出图的描红透明度和格宽应与预览一致，换格线不能恢复普通格子模式的尺寸。
    page.uncheck('#showPy')
    for fmt in ['svg','png']:
        page.click('#download')
        with page.expect_download() as event:
            page.click('#'+fmt)
        data = event.value.path().read_bytes()
        if fmt == 'svg':
            glyphs = ElementTree.fromstring(data).findall('.//{*}g/{*}text')
            assert len(glyphs)==12 and float(glyphs[0].get('x')) == 4.5
            assert glyphs[0].get('fill-opacity')=='0.35' and not glyphs[4].get('fill-opacity')
        else:
            image = fitz.Pixmap(data)
            # 同一「走」字：第一行深色，第二行 35% 不透明度。
            def darkest(y):
                return min(image.pixel(x,j)[0] for x in range(607,700) for j in range(y,y+94))
            assert darkest(348)<55 and 155<darkest(490)<200
    page.fill('#copySize','12')
    assert page.input_value('#copyCols') == '15'
    page.check('#showPy')
    page.select_option('#copyStyle','model')
    page.fill('#source','春'*15+'，'+'夏'*44+'秋')
    assert rows.first.locator('[data-read]').count() == 14
    assert page.inner_text('#pageNum') == '1 / 2'
    with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as doc:
        assert len(doc)==2 and '秋' not in doc[0].get_text() and doc[1].get_text().count('秋')==2
    page.select_option('#paperSize','A5')
    page.click('[data-orientation=landscape]')
    page.fill('#copySize','24')
    page.fill('#copyTraces','3')
    page.fill('#copyBlanks','3')
    assert page.is_visible('#copyWarning') and page.input_value('#copyCols')=='7'
    page.select_option('#paperSize','A4')
    page.click('[data-orientation=portrait]')
    page.click('[data-variant=poems]')
    page.click('[data-format=copy]')
    page.select_option('#copyStyle','all')
    page.fill('#copyTraces','0')
    page.fill('#copyBlanks','0')
    assert '孟浩然' in page.input_value('#title') and rows.locator('[data-read][fill-opacity]').count()==20
    page.set_viewport_size({'width':320,'height':820})
    for lang in ['zh-CN','zh-TW','ja','ko','en','es','fr','vi']:
        page.select_option('#language',lang)
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
    page.click('[data-mode=en]')
    page.click('[data-variant=paragraph]')
    page.fill('#source','One.\nTwo.')
    page.fill('#copyTraces','2')
    assert rows.all_text_contents()[:8] == ['One.']*3+['']+['Two.']*3+['']
    assert not errors, errors


def check_school(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(8000)
    page.goto(Path('index.html').resolve().as_uri())
    page.click('.allTools')
    urls = [page.locator(f'#types a[href*="/{slug}.html"]').evaluate('a=>a.href')
            for slug in ('excel','math','pinyin','pen','blank')]
    assert len(urls)==5
    for url,slug in zip(urls,['excel','math','pinyin','pen','blank']):
        page.goto(url)
        assert page.get_attribute('[rel=canonical]','href') == f'https://52zi.github.io/{slug}.html'
        assert page.is_visible('#toolIntro h1') and page.locator('#sheet svg').count()
    page.goto(urls[0])
    page.click('[data-variant=names]')
    original = page.input_value('#source')
    workbook = Workbook()
    workbook.active.append(['测试'])
    roster = workbook.create_sheet('名单')
    for row in [('序号','姓名'),(1,'王一'),(2,'李宁'),(3,'李宁')]:
        roster.append(row)
    stream = BytesIO()
    workbook.save(stream)
    page.click('#importBtn')
    def upload(name,data):
        page.set_input_files('#importFile',{'name':name,'mimeType':'application/octet-stream','buffer':data})
    upload('names.xlsx',stream.getvalue())
    page.select_option('#importSheet','1')
    page.select_option('#importColumn','1')
    page.check('#skipHeader')
    assert page.input_value('#importPreview')=='王一\n李宁\n李宁'
    page.check('#uniqueRows')
    assert page.input_value('#source') == original
    page.click('#importForm [type=submit]')
    assert page.input_value('#source') == '王一\n李宁'
    assert page.locator('#sheet g').first.text_content() == '王一'*3
    page.click('#importBtn')
    upload('names.csv',b'"A,B",2\r\n"C""D",3')
    page.check('#appendRows')
    assert page.input_value('#importPreview') == '王一\n李宁\nA,B\nC"D'
    upload('long.tsv',b'A'*2001)
    page.wait_for_selector('#importStatus.warning')
    assert page.is_disabled('#importForm [type=submit]')
    page.click('#cancelImport')
    assert page.input_value('#source')=='王一\n李宁'

    page.goto(urls[1])
    page.select_option('#operation','+-*/')
    page.select_option('#mathLimit','100')
    page.fill('#mathCount','40')
    def questions():
        return page.locator('.previewPage').first.locator('g text').all_text_contents()
    problems = questions()
    assert len(problems) == 40 and len(set(problems)) == 40
    page.fill('#mathCols','3')
    assert questions() == problems
    answers = page.locator('.previewPage').nth(1).locator('g text').all_text_contents()
    assert answers[::2] == problems
    for question,expected in zip(problems,answers[1::2]):
        a,op,b,_ = question.split()
        a,b = int(a),int(b)
        result = {'+':a+b,'−':a-b,'×':a*b,'÷':a/b}[op]
        assert 0 < result <= 100 and result == int(expected)
    with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as doc:
        assert len(doc)==2 and '答案' in doc[1].get_text() and '答案' not in doc[0].get_text()
    page.uncheck('#answers')
    assert page.inner_text('#pageNum')=='1 / 1' and questions()==problems
    page.click('#shuffle')
    assert questions()!=problems
    page.goto(urls[2])
    for variant,count in [('initials',23),('finals',24),('whole',16)]:
        page.click(f'[data-variant={variant}]')
        assert len(set(page.input_value('#source').split()))==count
    page.goto(urls[3])
    assert page.locator('#sheet path[stroke-dasharray]').count()>=5
    page.select_option('#pattern','loops')
    assert 'c' in page.locator('#sheet g path[stroke-dasharray]').first.get_attribute('d')
    page.goto(urls[4])
    page.uncheck('#showHeader')
    page.uncheck('#showPageNo')
    styles = set()
    for style in ['box','mi','tian','pinyin','four','lined']:
        page.select_option('#blankType',style)
        assert not page.locator('#sheet text').count()
        styles.add(page.locator('#sheet g').first.inner_html())
    assert len(styles)==6
    page.set_viewport_size({'width':320,'height':800})
    for lang in ['zh-CN','zh-TW','en','ja','ko','es','fr','vi']:
        page.select_option('#language',lang)
        assert page.evaluate('document.body.scrollWidth <= innerWidth'), lang
    assert not errors, errors


def check_paper_sizes(page):
    # 从编辑器直达链接开始，用实际 PDF 页框和下载文件核对尺寸与分页。
    page.set_default_timeout(5000)
    page.goto(Path('editor.html').resolve().as_uri())
    page.evaluate('document.fonts.ready')
    page.select_option('#language','en')
    assert page.inner_text('#themeToggle') == 'Dark'
    page.click('#themeToggle')
    assert page.inner_text('#themeToggle') == 'Light'
    assert page.inner_text('[data-orientation=landscape]') == 'Landscape'
    for paper,short,long in [('A4',210,297),('A3',297,420),('B5',176,250),('16K',184,260),
                             ('Letter',215.9,279.4),('Legal',215.9,355.6),('A5',148,210)]:
        page.select_option('#paperSize',paper)
        for direction,w,h in [('portrait',short,long),('landscape',long,short)]:
            page.click(f'[data-orientation={direction}]')
            total = int(page.inner_text('#pageNum').split('/')[1])
            preview = page.locator('.previewPage').first.bounding_box()
            assert abs(preview['width']/preview['height'] - w/h) < 0.001
            with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as doc:
                assert len(doc) == total
                for n,sheet in enumerate(doc,1):
                    assert abs(sheet.rect.width*25.4/72-w)<0.4 and abs(sheet.rect.height*25.4/72-h)<0.4
                    assert f'{n} / {total}' in sheet.get_text()
    assert page.inner_text('#pageNum') == '1 / 3'
    for fmt in ('svg','png'):
        page.click('#download')
        with page.expect_download() as event:
            page.click('#'+fmt)
        data = event.value.path().read_bytes()
        if fmt == 'svg':
            assert ElementTree.fromstring(data).get('viewBox') == '0 0 210 148'
        else:
            assert unpack('>II',data[16:24]) == (2480,1748)
    # A5 横向、四边 30 mm 时只能排下一行大格子，不应因插入空行而卡死或漏字。
    page.click('#openMargins')
    for margin in ['Top','Bottom','Left','Right']:
        page.fill('#margin'+margin,'30')
    page.click('#marginForm [type=submit]')
    page.fill('#size','24')
    page.check('#blank')
    assert page.is_visible('#paperWarning') and page.inner_text('#pageNum') == '1 / 8'
    page.click('[data-orientation=portrait]')
    assert page.is_hidden('#paperWarning')


def check_readings(page):
    page.fill('#source', '行')
    editor = page.locator('#plainText')
    label = page.locator('[data-read]').first
    for raw, expected in [('hang2', 'háng'), ('lv4', 'lǜ'), ('ma5', 'ma'), ('xíng', 'xíng')]:
        editor.fill(raw)
        assert label.text_content() == expected
    for invalid in ['háng2', 'nǐhǎo', 'nihao', 'háng háng', 'xyz']:
        editor.fill(invalid)
        assert editor.get_attribute('aria-invalid') == 'true'
        assert label.text_content() == 'xíng' and page.is_disabled('#copyPy')
    page.click('#restorePy')
    label.click()
    page.fill('#reading', 'háng2')
    page.click('[value=save]')
    assert page.is_visible('#correct')
    page.fill('#reading', 'hang2')
    page.click('[value=save]')
    assert editor.input_value() == 'háng'
    page.uncheck('#tone')
    assert editor.input_value() == 'hang'
    page.check('#tone')
    assert editor.input_value() == 'háng'
    for original in ['行é好', '行e\u0301好', 'A行3😀好\nA行3😀好']:
        page.fill('#source', original)
        before = editor.input_value()
        editor.fill(before.replace('xíng', 'háng'))
        assert editor.get_attribute('aria-invalid') == 'false'
        assert label.text_content() == 'háng'


def check_navigation(page):
    page.set_viewport_size({'width':1440,'height':1100})
    page.fill('#source', ' '.join(['银行'] * 40))
    for _ in range(7):
        page.click('#less')
    assert page.inner_text('#zoom') == '30%'
    for button, target in [('next',2),('next',3),('next',4),('next',5),('prev',4)]:
        page.click('#'+button)
        # 等待浏览器派发程序滚动的 scroll 事件，不能只读点击处理器刚写入的页码。
        page.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
        assert page.inner_text('#pageNum') == f'{target} / 5'
        if target == 2:
            page.click('#download')
            with page.expect_download() as event:
                page.click('#svg')
            assert event.value.suggested_filename.endswith('-2.svg')
            assert '2 / 5' in ''.join(ElementTree.parse(event.value.path()).getroot().itertext())
    page.select_option('#viewMode', 'paged')
    assert '4 / 5' in page.locator('#sheet').text_content()
    page.select_option('#viewMode', 'scroll')
    page.locator('#workspace').evaluate('el=>el.scrollTop=0')
    page.wait_for_function('document.querySelector("#pageNum").textContent === "1 / 5"')
    page.click('#zoom')


def check_long_article(page):
    page.fill('#source', '春天来了。'*2000)
    # 按调用次数检查缓存，不依赖机器速度。验证调色不会再次注音，最后一次颜色生效。
    calls = page.evaluate('''async () => {
        const py = pinyinPro.pinyin, color = document.getElementById('pyColor');
        let calls = 0;
        pinyinPro.pinyin = (...args) => { calls++; return py(...args); };
        try {
            for(let i=0;i<5;i++) {
                color.value = '#b8403'+i;
                color.dispatchEvent(new Event('input'));
            }
            await new Promise(requestAnimationFrame);
        } finally { pinyinPro.pinyin = py; }
        return calls;
    }''')
    assert calls == 0
    page.wait_for_function('document.querySelector("[data-read]").getAttribute("fill") === "#b84034"')
    # 字号改变才应触发布局重算。用大字号让万字示例跨过默认分批阈值。
    page.fill('#articleSize', '32')
    total = int(page.inner_text('#pageNum').split('/')[1])
    # 由 Chromium 的 PDF 接口驱动真实的 beforeprint / afterprint 生命周期。
    page.evaluate('window.print = () => {}')
    page.click('#print')
    page.wait_for_selector('#printDialog[open]')
    assert page.input_value('#printScope') == 'range' and page.input_value('#printTo') == '50'
    page.fill('#printFrom', '3')
    page.fill('#printTo', '2')
    assert page.is_disabled('#printForm [type=submit]')
    page.fill('#printTo', '5')
    page.click('#printForm [type=submit]')
    with fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf') as doc:
        assert len(doc) == 3
        for i,paper in enumerate(doc,3):
            assert f'{i} / {total}' in paper.get_text()
    assert page.locator('#printout svg').count() == 0
    page.evaluate('delete window.print')
    page.fill('#articleSize', '22')


def check(page):
    # 离线模式会阻止网络请求；同时记录尝试发出的 HTTP 请求，避免依赖回退掩盖问题。
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(4000)
    page.goto(Path('index.html').resolve().as_uri())
    assert page.is_hidden('#sponsor')
    assert page.locator('script[src*="googlesyndication"]').count() == 0
    page.click('.lead a[href*="type=article"]')
    page.wait_for_selector('#sheet svg')
    assert page.is_visible('#articleTools') and not page.locator('#sponsor').count()
    page.click('a.brand')
    page.click('.allTools')
    page.click('#types a[href*="type=words"]')
    page.wait_for_selector('#sheet svg')
    page.evaluate('document.fonts.ready')
    assert '练习内容' in page.locator('body').aria_snapshot()
    source = page.locator('#source')
    sheet = page.locator('#sheet')
    readings = sheet.locator('[data-read]')
    assert readings.first.text_content() == 'chūn'

    # 解析实际下载的内容，检查 SVG 纸张坐标及文字、PNG 文件头中的宽高。
    for fmt in ('svg', 'png'):
        page.click('#download')
        with page.expect_download() as event:
            page.click('#' + fmt)
        data = event.value.path().read_bytes()
        if fmt == 'svg':
            svg = ElementTree.fromstring(data)
            assert svg.get('viewBox') == '0 0 210 297' and '春' in ''.join(svg.itertext())
        else:
            assert unpack('>II', data[16:24]) == (2480, 3508)

    check_readings(page)
    check_navigation(page)
    page.click('[data-variant=article]')
    check_long_article(page)
    # 表情占两个 UTF-16 代码单元；连续的“行”读音不同，重复段落也要逐次保留。
    source.fill('A😀，123456银行行走\n重庆\n重庆')
    assert readings.all_text_contents() == ['yín','háng','xíng','zǒu','chóng','qìng','chóng','qìng']
    readings.nth(1).click()
    page.fill('#reading', 'xing2')
    page.click('[value=save]')
    assert readings.nth(1).text_content() == 'xíng'
    page.uncheck('#tone')
    assert readings.nth(1).text_content() == 'xing'
    # 两种阅读排版都应有可用的更多设置，改变位置但不丢掉人工校音。
    page.click('#options summary')
    for fmt in ('reading','pinyin'):
        page.click(f'[data-format={fmt}]')
        assert page.is_visible('#articleSpacing') and page.is_hidden('#traceColor')
        x = lambda i: float(readings.nth(i).get_attribute('x'))
        distance = x(1) - x(0)
        page.fill('#articleSpacing','2.5')
        assert abs(x(1) - x(0) - distance - 2.5) < .01
        left = x(0)
        page.check('#centerLines')
        assert x(0) > left and readings.nth(1).text_content() == 'xing'
        page.uncheck('#centerLines')
        page.fill('#articleSpacing','0')
    assert '银' not in sheet.text_content() and '😀' in sheet.text_content()
    assert page.input_value('#plainText') == 'A😀，123456yin xing xing zou\nchong qing\nchong qing'
    page.click('[data-format=grid]')
    assert page.is_hidden('#articleSpacing') and page.is_hidden('#centerLines') and page.is_visible('#scale')
    page.click('#options summary')
    assert readings.nth(1).text_content() == 'xing'
    page.select_option('#study', 'dictate')
    assert '银' not in sheet.text_content() and 'yin' in sheet.text_content()
    page.select_option('#study', 'writePy')
    assert not readings.count() and '银' in sheet.text_content()
    page.select_option('#study', 'normal')
    # 默认每页 10 列 × 8 行。第 81 字是唯一的“秋”，用它定位丢字、重印和跨页错误。
    source.fill('春' * 80 + '秋')
    assert page.inner_text('#pageNum') == '1 / 2'
    page.click('#next')
    assert '秋' in sheet.text_content()
    with fitz.open(stream=page.pdf(prefer_css_page_size=True), filetype='pdf') as doc:
        assert len(doc) == 2 and '秋' in doc[1].get_text() and '秋' not in doc[0].get_text()
        assert all(abs(p.rect.width-595)<1 and abs(p.rect.height-842)<1 for p in doc)
        assert len(doc[0].get_drawings()) > 10
    page.click('#clear')
    assert not readings.count() and sheet.locator('path').count() > 0

    page.click('[data-mode=en]')
    assert 'Aa' in sheet.text_content()
    page.click('[data-variant=vocab]')
    assert 'apple' in sheet.text_content()
    page.click('[data-variant=paragraph]')
    source.fill('How are you? ' * 40)
    assert all(n < 181 for n in sheet.locator('g text').evaluate_all('els => els.map(e => e.getComputedTextLength())'))
    page.click('[data-mode=num]')
    page.click('[data-variant=groups]')
    source.fill('123')
    assert sheet.locator('g').first.text_content() == '123123123'
    page.click('[data-mode=py]')
    source.fill('ni3 lv4')
    assert 'nǐ' in sheet.text_content() and 'lǜ' in sheet.text_content()
    page.click('[data-variant=fromHan]')
    source.fill('银行')
    assert 'háng' in sheet.text_content()
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_function('document.querySelector("#sheet").clientWidth < 390')
    assert page.evaluate('document.body.scrollWidth <= innerWidth')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_EXECUTABLE') or None)
        try:
            if '--practice' in sys.argv:
                check_practice(browser.new_page(offline=True))
            else:
                check(browser.new_page(offline=True))
                check_preferences(browser.new_page(offline=True,color_scheme='dark'))
                check_paper_sizes(browser.new_page(offline=True,color_scheme='light'))
                check_practice(browser.new_page(offline=True))
                check_copywork(browser.new_page(offline=True))
                check_school(browser.new_page(offline=True))
        finally:
            browser.close()
    if '--practice' in sys.argv:
        print('PASS: [REDACTED] checks only')
        sys.exit(0)
    print('PASS: offline, readings, Unicode, zoom, long article, print range, 14 paper layouts, SVG/PNG, strokes, names, grades, poems, copywork, XLSX/CSV, math, pen, pinyin, blank sheets, mobile, languages and themes')
