"""离线入口、当前工具、草稿历史和窄屏导航。"""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    page = browser.new_page(offline=True)
    page.set_default_timeout(5000)
    errors, requests = [], []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('request', lambda req: requests.append(req.url))

    def shot(name):
        if os.getenv('LEARN_SHOTS'):
            page.screenshot(path=Path(os.environ['LEARN_SHOTS']) / f'nav-{name}.png')

    def viewport(width):
        page.set_viewport_size({'width':width,'height':820})
        page.wait_for_function('document.documentElement.scrollWidth <= innerWidth+1')
        assert page.evaluate('''[...document.querySelectorAll('header a,header button:not(#formats button)')].every(el=>{
          const r=el.getBoundingClientRect(); return r.width>0 && r.left>=-1 && r.right<=innerWidth+1
        })'''), (page.url,width)

    page.goto((root/'index.html').as_uri())
    assert page.is_hidden('#types') and page.get_attribute('.allTools','aria-expanded') == 'false'
    hero = page.locator('.hero').bounding_box()
    assert hero['y'] == page.locator('header').bounding_box()['height']
    shot('home')
    assert page.is_visible('header .finder input')
    page.hover('.allTools')
    assert page.locator('.toolGroups>div').count() == 6
    tools = page.locator('[data-tool]').evaluate_all('links=>links.map(a=>a.dataset.tool)')
    assert len(set(tools)) == len(tools) == 38 and {'markdown','markdown-editor'} <= set(tools)
    assert page.locator('.hero').bounding_box() == hero
    assert page.locator('[data-tool]:visible').count() == 38
    assert page.locator('[data-tool=math]').bounding_box()['x'] > page.locator('[data-tool=words]').bounding_box()['x']
    shot('desktop-menu')
    # 离开后在倒计时内回来，第一次计时应失效；再次离开满五秒才收起。
    page.mouse.move(2,2)
    page.wait_for_timeout(4200)
    assert page.is_visible('#types')
    page.hover('[data-tool=math]')
    page.wait_for_timeout(1100)
    assert page.is_visible('#types')
    page.mouse.move(2,2)
    page.wait_for_timeout(4700)
    assert page.is_visible('#types')
    page.wait_for_selector('#types',state='hidden',timeout=1200)
    page.press('.allTools','Enter')
    assert page.is_visible('[data-tool=single]:focus')
    page.keyboard.press('Escape')
    assert page.is_hidden('#types') and page.is_visible('.allTools:focus')
    page.click('.allTools')
    page.mouse.click(2,2)
    assert page.is_hidden('#types')
    viewport(320)
    assert page.locator('.allTools').bounding_box()['height'] <= 40
    shot('small')
    page.hover('.allTools')
    assert page.locator('[data-tool]:visible').count() == 38
    shot('mobile-menu')
    page.click('#types>button')
    assert page.is_hidden('#types')
    mobile = browser.new_page(offline=True,has_touch=True,viewport={'width':375,'height':720})
    mobile.goto((root/'index.html').as_uri())
    mobile.tap('.allTools')
    assert mobile.locator('[data-tool]:visible').count() == 38
    mobile.tap('.allTools')
    assert mobile.is_hidden('#types')
    mobile.tap('.allTools')
    mobile.tap('[data-tool=excel]')
    mobile.wait_for_url('**/excel.html*')
    mobile.close()
    page.click('.finder input')
    assert page.is_visible('#types') and page.is_visible('.finder input:focus')
    page.fill('.finder input','不存在的工具')
    assert page.is_visible('#types [role=status]') and not page.locator('[data-tool]:visible').count()
    page.fill('.finder input','拼音')
    assert page.is_visible('[data-tool=article]') and page.is_visible('[data-tool=syllables]')
    page.fill('.finder input','')
    assert page.locator('[data-tool]:visible').count() == 38
    page.fill('.finder input','课文抄写')
    page.press('.finder input','Enter')
    page.wait_for_selector('[data-format=copy][aria-pressed=true]')
    page.fill('#source','保留我的原文')
    page.hover('.allTools')
    assert page.is_visible('#source:focus')
    page.wait_for_selector('dialog[open] [data-tool=copy][aria-current]')
    shot('dialog')
    page.click('[data-tool=math]')
    page.wait_for_selector('[data-variant=math][aria-pressed=true]')
    page.click('.allTools')
    page.click('[data-tool=excel]')
    page.wait_for_selector('#importDialog[open]')
    page.keyboard.press('Escape')
    page.go_back()
    page.wait_for_selector('[data-variant=math][aria-pressed=true]')
    page.go_back()
    page.wait_for_selector('[data-format=copy][aria-pressed=true]')
    assert page.input_value('#source') == '保留我的原文'
    assert '保留' not in page.evaluate('decodeURI(location.href)')
    page.go_forward()
    page.wait_for_selector('[data-variant=math][aria-pressed=true]')
    page.click('.allTools')
    page.click('[data-tool=article]')
    page.click('[data-format=grid]')
    page.click('[data-mode=tools]')
    page.go_back()
    page.wait_for_selector('[data-format=grid][aria-pressed=true]')
    assert page.input_value('#source') == '保留我的原文'
    page.go_forward()
    page.wait_for_selector('[data-variant=math][aria-pressed=true]')
    for width in (320,375,768,1024,1280,1500):
        viewport(width)
    shot('editor')
    page.click('#themeToggle')
    page.select_option('#language','en')
    page.click('.allTools')
    assert page.is_visible('.toolGroups h3:has-text("Math practice")')
    assert page.get_attribute('.finder input','placeholder') == 'Search tools'
    page.click('[data-tool="#vertical"]')
    page.wait_for_selector('.sum')
    assert page.inner_text('#kind') == 'Column math'
    assert page.get_attribute('html','data-theme') == 'dark'
    assert not any('unihan.js' in url for url in requests)
    page.fill('#title','保留我的标题')
    page.select_option('#language','fr')
    assert page.input_value('#title') == '保留我的标题'
    viewport(375)
    shot('dark')
    page.click('nav a[href="#dictionary"]')
    page.wait_for_selector('#glyph svg')
    assert sum('unihan.js' in url for url in requests) == 1
    for name in ('guide','privacy','blank','excel','math','pen','pinyin'):
        page.goto((root/f'{name}.html').as_uri())
        viewport(320)
        page.click('.allTools')
        assert page.locator('dialog[open] [data-tool]').count() == len(tools)
        page.keyboard.press('Escape')
    page.goto((root/'index.html').as_uri()+'#types')
    page.wait_for_selector('#types[open]')
    assert not errors, errors
    browser.close()
    print('PASS: tool directory, mobile navigation, draft history, preferences and lazy data')
