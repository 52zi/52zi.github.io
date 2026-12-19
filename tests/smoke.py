"""Offline end-to-end checks. Run from the repository root: python tests/smoke.py"""
from pathlib import Path
from struct import unpack
from xml.etree import ElementTree

import fitz
from playwright.sync_api import sync_playwright


def check(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(4000)
    page.goto(Path('index.html').resolve().as_uri())
    page.evaluate('document.fonts.ready')
    assert '练习内容' in page.locator('body').aria_snapshot()
    source = page.locator('#source')
    sheet = page.locator('#sheet')
    readings = sheet.locator('[data-read]')
    assert readings.first.text_content() == 'chūn'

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

    page.click('[data-variant=article]')
    source.fill('A😀，123456银行行走\n重庆\n重庆')
    assert readings.all_text_contents() == ['yín','háng','xíng','zǒu','chóng','qìng','chóng','qìng']
    readings.nth(1).click()
    page.fill('#reading', 'xing2')
    page.click('[value=save]')
    assert readings.nth(1).text_content() == 'xíng'
    page.uncheck('#tone')
    assert readings.nth(1).text_content() == 'xing'
    page.click('[data-format=pinyin]')
    assert '银' not in sheet.text_content() and '😀' in sheet.text_content()
    assert page.input_value('#plainText') == 'A😀，123456yin xing xing zou\nchong qing\nchong qing'
    page.click('[data-format=grid]')
    assert readings.nth(1).text_content() == 'xing'
    page.select_option('#study', 'dictate')
    assert '银' not in sheet.text_content() and 'yin' in sheet.text_content()
    page.select_option('#study', 'writePy')
    assert not readings.count() and '银' in sheet.text_content()
    page.select_option('#study', 'normal')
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
        browser = pw.chromium.launch()
        try:
            check(browser.new_page(offline=True))
        finally:
            browser.close()
    print('PASS: offline, reading corrections, A4 pagination, SVG/PNG, four modes, mobile width')
