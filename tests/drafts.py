"""离线验证编辑器刷新恢复与主动清除。"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    p = browser.new_page(viewport={'width': 320, 'height': 800})
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    url = Path('editor.html').resolve().as_uri()
    key = "'moge.drafts.v1:'+location.pathname"
    p.goto(url+'?type=article')
    p.fill('#source', '不暂存')
    p.reload()
    assert p.input_value('#source') != '不暂存' and not p.is_checked('#keepDrafts')
    p.check('#keepDrafts')
    p.fill('#source', '银行')
    p.fill('#plainText', 'yin2 xing2')
    p.fill('#title', '我的标题')
    p.select_option('#paperSize', 'A5')
    p.click('[data-orientation=landscape]')
    p.uncheck('#showName')
    p.select_option('#font', 'song')
    p.reload()
    assert p.is_checked('#keepDrafts'), (p.text_content('#draftStatus'), errors)
    assert p.input_value('#source') == '银行' and p.input_value('#title') == '我的标题'
    assert p.locator('[data-read]').last.text_content() == 'xíng'
    assert p.input_value('#paperSize') == 'A5' and not p.is_checked('#showName')
    assert p.get_attribute('[data-orientation=landscape]', 'aria-pressed') == 'true'
    assert p.input_value('#font') == 'song'
    for lang in ('zh-TW','en','ja','ko','es','fr','vi','zh-CN'):
        p.select_option('#language', lang)
        assert p.evaluate('document.body.scrollWidth <= innerWidth')
        assert p.input_value('#title') == '我的标题'
    for kind in ('poems', 'grades'):
        p.evaluate('k=>ToolNav.openEditor(k)', kind)
        p.fill('#source', '')
        p.select_option('#preset', index=1)
        p.fill('#source', '春天'+kind)
        p.reload()
        assert p.input_value('#source') == '春天'+kind
        p.select_option('#preset', index=0)
        assert not p.input_value('#source')
    # 滚动模式只挂载视口附近的 SVG，逐页读取才能比较完整的题目和答案。
    def math_pages():
        p.select_option('#viewMode', 'paged')
        pages = []
        while True:
            text = p.locator(f'#sheet [data-page="{len(pages)}"] > svg').text_content()
            assert text
            pages.append(text)
            if p.is_disabled('#next'):
                return pages
            p.click('#next')

    p.goto(url+'?type=math')
    p.click('#shuffle')
    questions = math_pages()
    p.reload()
    assert p.is_checked('#keepDrafts') and questions == math_pages()
    p.goto(url+'?type=copy')
    assert p.input_value('#source') == '银行', (p.input_value('#source')[:20], p.text_content('#draftStatus'), errors)
    assert p.evaluate("new URL(location).searchParams.get('type')==='copy' && !decodeURI(location.href).includes('银行')"), p.url
    assert p.evaluate("!JSON.stringify([localStorage,history.state]).includes('银行')")
    p.fill('#source','关闭前')
    p.uncheck('#keepDrafts')
    assert p.input_value('#source') == '关闭前'
    p.reload()
    assert p.input_value('#source') != '关闭前' and not p.evaluate(f'sessionStorage.getItem({key})')
    p.check('#keepDrafts')
    p.evaluate(f"sessionStorage.removeItem({key})")
    p.evaluate("dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
    assert not p.is_checked('#keepDrafts')
    p.evaluate(f"sessionStorage.setItem({key},'{{')")
    p.reload()
    assert p.is_visible('#draftStatus') and not p.is_checked('#keepDrafts')
    p.evaluate("() => { Storage.prototype.setItem=()=>{throw Error()} }")
    p.check('#keepDrafts')
    assert '异常' in p.text_content('#draftStatus')
    p.fill('#source','继续编辑')
    assert p.is_visible('#sheet svg') and not errors, errors
    browser.close()
    print('PASS: draft reload, isolation, privacy and storage failures')
