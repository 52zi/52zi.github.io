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
    p.click('[data-variant=lessons]')
    p.set_viewport_size({'width':320,'height':800})
    p.click('#pickLessons')
    p.uncheck('#lessonAppend')
    p.select_option('#lessonKind','old')
    books = ['first','second','二上','二下','三上','三下','四上','四下','五上','五下','六上','六下']
    counts = [100,200,250,250,250,250,250,250,220,180,180,120]
    groups = [26,29,28,29,20,21,20,20,21,16,18,12]
    combined = ''
    for kind, count, size in zip(books,counts,groups,strict=True):
        p.select_option('#lessonBook',kind)
        assert not p.locator('#lessonList input:checked').count()
        assert p.locator('#lessonList input').count() == size
        if kind in ('五下','六下'):
            assert p.eval_on_selector_all('#lessonUnit option','opts=>opts.map(o=>o.value).join("")') == ('1245678' if kind=='五下' else '12345')
        if kind == '二上':
            assert '小蝌蚪找妈妈' in p.text_content('#lessonList') and '场景歌' in p.text_content('#lessonList')
        p.check('#lessonAll')
        chars = p.text_content('#lessonResult')
        assert len(chars) == count and len(set(chars)) == count
        combined += chars
        if kind in ('first','second'):
            assert p.evaluate('s=>[...s].every(c=>Schoolbook.words.get(c).includes(c))',chars)
    assert len(combined)==2500 and len(set(combined))==2486
    for lang in p.evaluate('Object.keys(Preferences.languages)'):
        p.evaluate('lang=>Preferences.language(lang)',lang)
        assert p.text_content('#lessonResult') == chars
        assert p.evaluate('lessonDialog.scrollWidth<=lessonDialog.clientWidth')
    p.evaluate('Preferences.language(Object.keys(Preferences.languages)[0])')
    p.select_option('#lessonBook','second')
    p.uncheck('#lessonAll')
    p.select_option('#lessonUnit','4')
    assert p.locator('#lessonList input:visible').count() == 4
    assert p.evaluate('lessonDialog.scrollWidth<=lessonDialog.clientWidth')
    p.locator('#lessonList input:visible').first.check()
    p.select_option('#lessonUnit','1')
    p.check('#lessonAll')
    assert p.locator('#lessonList input:checked').count() == 5
    p.uncheck('#lessonAll')
    assert p.text_content('#lessonResult') == '思床前光低故乡'
    p.click('#lessonApply')
    assert p.input_value('#source') == '思床前光低故乡'
    p.check('#combined')
    p.reload()
    assert p.is_checked('#combined')
    p.wait_for_selector('#sheet rect[data-glyph="思"]')
    assert p.locator('#sheet rect[data-glyph="思"]').count() == 9
    with fitz.open(stream=p.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
        assert len(pdf) == 2 and '思念' in pdf[0].get_text() and '家乡' in pdf[1].get_text()
    p.set_viewport_size({'width':1280,'height':900})
    p.click('#pickLessons')
    p.select_option('#lessonKind','old')
    p.select_option('#lessonBook','二上')
    p.uncheck('#lessonAppend')
    p.locator('#lessonList input').first.check()
    p.click('#lessonApply')
    assert p.input_value('#source') == '两哪宽顶眼睛肚皮孩跳'
    p.wait_for_selector('#sheet rect[data-glyph="两"]')
    with fitz.open(stream=p.pdf(prefer_css_page_size=True),filetype='pdf') as pdf:
        assert '两' in pdf[0].get_text() and '跳' in pdf[-1].get_text()
    p.fill('#source','山沊')
    p.wait_for_selector('#sheet rect[data-glyph="山"]')
    assert '高山' in p.text_content('#sheet') and not p.locator('#sheet rect[data-glyph="沊"]').count()
    p.locator('#sheet [data-read]').first.click()
    p.fill('#reading','shan4')
    p.press('#reading','Enter')
    assert '高山' not in p.text_content('#sheet')
    p.select_option('#study','dictate')
    assert not p.locator('#sheet [data-glyph]').count() and not errors, errors
    browser.close()
    print('PASS: lesson selection, isolation, deduplication, last page and PDF')
