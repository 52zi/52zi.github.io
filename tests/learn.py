"""离线工坊：查字、复习、题目稳定性和各纸型的实际 PDF 分页。"""
import os
from pathlib import Path

import fitz
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    page = browser.new_page(offline=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    page.goto((root / 'index.html').as_uri())
    page.click('.allTools')
    page.locator('a[href$="#dictionary"]').first.click()
    page.wait_for_selector('#glyph svg[aria-label="春"]')
    # 独立页面模拟补充分片失败与重试，不改变后续复习本的历史记录。
    check = browser.new_page(offline=True)
    check.set_default_timeout(6000)
    check.goto((root / 'learn.html').as_uri() + '#dictionary')
    check.wait_for_selector('#glyph svg')
    check.evaluate('''() => {
        const append = document.head.append.bind(document.head);
        document.head.append = script => {
            if (!script.src.includes('/extra-strokes/9.js')) return append(script);
            document.head.append = append;
            window.failShard = () => script.onerror(new Event('error'));
        };
    }''')
    check.fill('#search input', '汙')
    check.click('#search button')
    check.wait_for_function('!!window.failShard')
    assert '正在加载' in check.inner_text('#progress') and check.is_disabled('#play')
    check.evaluate('failShard()')
    check.click('#progress button')
    check.wait_for_selector('#glyph svg[aria-label="汙"]')
    assert check.locator('#glyph path').count() == 6
    check.click('#step')
    assert check.inner_text('#progress') == '1 / 6 笔'
    check.click('#play')
    check.wait_for_function("document.querySelector('#progress').textContent === '6 / 6 笔'")
    check.fill('#search input', '龘')
    check.click('#search button')
    check.wait_for_selector('#glyph svg[aria-label="龘"]')
    assert check.locator('#glyph path').count() == 48 and '龍 × 3' in check.inner_text('#orderHint')
    check.click('#step')
    assert check.inner_text('#progress') == '1 / 48 笔'
    check.set_viewport_size({'width':320, 'height':800})
    for c, ids in [('沝','⿰水水'),('烎','⿱开火'),('囦','⿴囗水')]:
        check.fill('#search input', c)
        check.click('#search button')
        check.wait_for_selector(f'#glyph svg[aria-label="{c}"]')
        assert f'{c}：{ids[1]} + {ids[2]}' in check.inner_text('#orderHint')
        assert check.evaluate('''() => {
            const [a,b] = [...document.querySelectorAll('#glyph svg > g > g')].map(g=>g.getBoundingClientRect());
            const op = mogeComponents[document.querySelector('#search input').value][0];
            return document.body.scrollWidth <= 320 && (op==='⿰' ? a.right<b.left : op==='⿱' ? a.bottom<b.top : a.left<b.left && a.right>b.right);
        }''')
    for i in range(1,8):
        check.click('#step')
        assert check.locator(f'#orderSteps span:nth-child({i})[aria-current=step]').count() == 1
        if i in (3,7):
            char, idx = ('水',0) if i == 3 else ('囗',2)
            assert check.locator('#glyph path[fill="#be462e"]').get_attribute('d') == check.evaluate(f'Practice.paths["{char}"][{idx}]')
    # 沊先冘后水，播放时检查字形和标签同步，结束后能重新单步。
    check.fill('#search input', '沊')
    check.click('#search button')
    check.wait_for_selector('#glyph svg[aria-label="沊"]')
    assert check.evaluate('''() => [...document.querySelectorAll('#glyph path')].map(p=>p.getAttribute('d')).join() ===
        [...Practice.paths.冘,...Practice.paths.水].join()''')
    check.click('#play')
    check.wait_for_function('''() => document.querySelector('#orderSteps span:nth-child(5)[aria-current=step]') &&
        document.querySelector('#glyph path[fill="#be462e"]').getAttribute('d') === Practice.paths.水[0]''')
    check.wait_for_selector('#progress:has-text("8 / 8 笔")')
    check.click('#step')
    assert check.inner_text('#progress') == '1 / 8 笔'
    for c in '嫐亯徾':
        check.fill('#search input', c)
        check.click('#search button')
        check.wait_for_selector(f'#glyph svg[aria-label="{c}"]')
        assert check.locator('#glyph path').count() == check.evaluate('c=>Unihan[c][1]', c)
        assert check.evaluate('document.body.scrollWidth <= innerWidth')
    check.fill('#search input', '丼')
    check.click('#search button')
    check.wait_for_selector('#orderSteps span')
    assert check.locator('#orderSteps span').all_text_contents() == ['横/提','横/提','撇','竖','点/捺']
    assert check.evaluate('document.body.scrollWidth <= innerWidth')
    check.click('#play')
    check.wait_for_selector('#orderSteps span:last-child[aria-current=step]')
    assert check.inner_text('#progress') == '5 / 5 笔'
    assert check.evaluate('Object.entries(mogeOrder.codes).every(([c,s])=>s.length===Unihan[c][1] && /^[1-5]+$/.test(s))')
    check.fill('#search input', '海')
    check.click('#search button')
    check.wait_for_selector('#glyph svg[aria-label="海"]')
    assert not check.inner_text('#orderSteps') and not check.inner_text('#orderHint')
    check.fill('#search input', '鿿')
    check.click('#search button')
    check.wait_for_selector('#progress:has-text("暂未收录")')
    assert check.is_disabled('#play') and check.is_disabled('#step')
    check.close()
    assert page.locator('header').bounding_box()['y'] == 0
    if os.getenv('LEARN_SHOTS'):
        page.screenshot(path=Path(os.environ['LEARN_SHOTS']) / 'learn-lookup.png')
    page.fill('#search input', '海')
    page.click('#search button')
    page.wait_for_selector('#glyph svg[aria-label="海"]')
    assert page.locator('#glyph path').count() == 10
    assert '部首 水' in page.inner_text('#facts')
    page.select_option('#count', '10')
    while page.is_visible('#more'):
        page.click('#more')
    hits = page.locator('#matches button').all_text_contents()
    assert '海' in hits and '江' not in hits and len(hits) == int(page.inner_text('#total').split()[0])
    page.click('#play')
    page.wait_for_function("document.querySelector('#progress').innerText.includes(' / ')")
    page.click('#play')
    page.click('#step')
    assert page.locator('#glyph path[fill="#be462e"]').count() == 1
    page.click('#stars')
    page.click('#mistakes')
    page.click('nav a[href="#review"]')
    page.reload()
    page.wait_for_selector('#lists .characters button')
    assert page.locator('#lists .characters button:not(.remove)').all_text_contents() == ['海']*3
    page.get_by_role('button', name='从历史记录移除海').click()
    page.reload()
    page.wait_for_selector('#lists .characters button')
    assert page.locator('#lists .characters button:not(.remove)').all_text_contents() == ['海']*2
    page.get_by_role('button', name='识字卡').first.click()
    assert page.inner_text('.cards b') == '海'
    page.fill('#text', '海'*13)
    for kind in ('vertical','ten','times','cards','pairs','essay','poem','brush','schedule','plan','check'):
        page.click('.allTools')
        page.click(f'dialog a[href="#{kind}"]')
        page.wait_for_selector(f'article .{kind}')
        assert page.is_visible(f'#templates [aria-current][href="#{kind}"]')
        if kind == 'vertical':
            before = page.locator('.sum').all_text_contents()
            page.check('#answers')
            for expr, result in zip(before, page.locator('.sum strong').all_text_contents()):
                op = '−' if '−' in expr else '+'
                a, b = map(int,expr.split(op))
                assert (a-b if op == '−' else a+b) == int(result)
            page.select_option('#op','除法')
            assert page.locator('.division').count() == 16
            assert page.locator('.division').evaluate_all('els=>els.every(e=>Number(e.children[1].textContent)*Number(e.children[0].textContent)===Number(e.children[2].textContent))')
            sums = page.locator('.sum').all_text_contents()
            page.click('#templates a[href="#times"]')
            page.wait_for_selector('.times')
            page.go_back()
            page.wait_for_selector('.division')
            assert sums == page.locator('.sum').all_text_contents()
        if kind == 'schedule':
            page.fill('#text','数学 - 语文\n\n- - 体育')
            assert page.locator('tbody tr').first.locator('td').all_text_contents() == ['1','数学','','语文','','']
            assert page.locator('tbody tr:nth-child(3) td:nth-child(4)').inner_text() == '体育'
        if kind == 'ten':
            assert page.locator('.ten>div').count() == 12
            assert page.evaluate('drafts.get(kind).items.every(([a,,b,v])=>a<10 && b<10 && v===a+b && v>10)')
        if kind == 'times':
            assert page.locator('.times span').count() == 45
        if kind == 'pairs':
            page.fill('#text','错误')
            assert page.is_disabled('#print')
            page.fill('#text','小树 sapling')
            assert 'sapling' in page.inner_text('.pairs')
        for width in (320,375,1280):
            page.set_viewport_size({'width':width,'height':850})
            page.wait_for_function('document.documentElement.scrollWidth<=innerWidth+1')
            if os.getenv('LEARN_SHOTS') and kind in ('poem','ten','brush'):
                page.screenshot(path=Path(os.environ['LEARN_SHOTS']) / f'learn-{kind}-{width}.png')
        pdf = fitz.open(stream=page.pdf(prefer_css_page_size=True), filetype='pdf')
        assert len(pdf) == (2 if kind in ('cards','brush') else 1), kind
        assert all(abs(p.rect.width-595)<2 and p.get_text().strip() for p in pdf), kind
    assert not errors, errors
    browser.close()
    print('Offline lookup, review, 11 templates and A4 PDF checks passed')
