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
    page.locator('a[href$="#dictionary"]').first.click()
    page.wait_for_selector('#glyph svg[aria-label="春"]')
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
    assert page.locator('#lists .characters button').all_text_contents() == ['海']*3
    page.get_by_role('button', name='识字卡').first.click()
    assert page.inner_text('.cards b') == '海'
    page.fill('#text', '海'*13)
    for kind in page.locator('#kind option').evaluate_all('els=>els.map(e=>e.value)'):
        page.select_option('#kind',kind)
        page.wait_for_selector(f'article .{kind}')
        if kind == 'vertical':
            before = page.locator('.sum').all_text_contents()
            page.check('#answers')
            for expr, result in zip(before, page.locator('.sum strong').all_text_contents()):
                op = '−' if '−' in expr else '+'
                a, b = map(int,expr.split(op))
                assert (a-b if op == '−' else a+b) == int(result)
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
        for width in (375,1280):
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
