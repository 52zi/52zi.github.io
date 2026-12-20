"""离线多课选字、末页补行和打印回归。"""
import os
from pathlib import Path
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    p = browser.new_page(viewport={'width':320,'height':800})
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(Path('editor.html').resolve().as_uri()+'?type=grades')
    p.fill('#source','单课草稿')
    p.click('[data-variant=lessons]')
    p.click('#pickLessons')
    p.fill('#lessonText','山水，山！\n水月\n123 ABC')
    assert p.text_content('#lessonResult') == '山水月'
    p.locator('#lessonList input').last.uncheck()
    assert p.text_content('#lessonResult') == '山水'
    assert p.evaluate('lessonDialog.scrollWidth<=lessonDialog.clientWidth')
    p.click('#lessonApply')
    p.check('#fillPage')
    p.check('#keepDrafts')
    p.reload()
    assert p.input_value('#source') == '山水' and p.is_checked('#fillPage')
    assert p.locator('#sheet [data-glyph]').count() == 8*3
    with fitz.open(stream=p.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
        assert len(pdf) == 1 and pdf[0].get_text().count('山') == 12
    p.click('#pickLessons')
    p.fill('#lessonText','水月')
    assert p.text_content('#lessonResult') == '山水月'
    p.click('#lessonApply')
    p.click('#pickLessons')
    for kind in ('grades','poems'):
        p.select_option('#lessonKind',kind)
        p.check('#lessonAll')
        assert p.locator('#lessonList input:checked').count() == 12
        result = p.text_content('#lessonResult')
        assert len(result) == len(set(result)) > 100
    p.click('#lessonCancel')
    assert p.input_value('#source') == '山水月'
    p.set_viewport_size({'width':1280,'height':900})
    p.fill('#source','天地玄黄宇宙洪荒山')
    with fitz.open(stream=p.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
        assert len(pdf) == 2 and '山' in pdf[1].get_text() and '天' in pdf[1].get_text()
    p.uncheck('#fillPage')
    assert p.locator('#sheet [data-glyph]').count() == 9*3
    p.click('[data-variant=grades]')
    assert p.input_value('#source') == '单课草稿' and not errors, errors
    browser.close()
    print('PASS: lesson selection, isolation, deduplication, last page and PDF')
