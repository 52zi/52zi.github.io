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
    page.click('.allTools')
    assert page.locator('.toolGroups>div').count() == 6
    tools = page.locator('[data-tool]').evaluate_all('links=>links.map(a=>a.dataset.tool)')
    assert len(set(tools)) == len(tools) == 36
    assert page.locator('.hero').bounding_box() == hero
    assert page.locator('.toolItems:visible').count() == 1
    page.click('.toolGroups button:has-text("数学练习")')
    assert page.is_visible('[data-tool=math]') and page.is_hidden('[data-tool=words]')
    assert page.locator('[data-tool=math]').bounding_box()['x'] > page.locator('.toolGroups button').first.bounding_box()['x']
    shot('desktop-menu')
    page.keyboard.press('Escape')
    assert page.is_hidden('#types') and page.is_visible('.allTools:focus')
    page.click('.allTools')
    page.mouse.click(2,2)
    assert page.is_hidden('#types')
    viewport(320)
    assert page.locator('.allTools').bounding_box()['height'] <= 40
    shot('small')
    page.click('.allTools')
    assert not page.locator('.toolItems:visible').count()
    page.click('.toolGroups button:has-text("数学练习")')
    assert page.is_visible('[data-tool=math]')
    shot('mobile-menu')
    page.click('.toolGroups button:has-text("数学练习")')
    assert page.is_hidden('[data-tool=math]')
    page.click('.allTools')
    assert page.is_hidden('#types')
    page.click('.allTools')
    page.fill('.finder input','不存在的工具')
    assert page.is_visible('#types [role=status]') and not page.locator('[data-tool]:visible').count()
    page.fill('.finder input','拼音')
    assert page.is_visible('[data-tool=article]') and page.is_visible('[data-tool=syllables]')
    page.fill('.finder input','')
    assert not page.locator('.toolItems:visible').count()
    page.fill('.finder input','课文抄写')
    page.press('.finder input','Enter')
    page.wait_for_selector('[data-format=copy][aria-pressed=true]')
    page.fill('#source','保留我的原文')
    page.click('.allTools')
    page.wait_for_selector('dialog[open] [data-tool=copy][aria-current]')
    shot('dialog')
    page.click('.toolGroups button:has-text("数学练习")')
    page.click('[data-tool=math]')
    page.wait_for_selector('[data-variant=math][aria-pressed=true]')
    page.click('.allTools')
    page.click('.toolGroups button:has-text("课堂与计划")')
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
    page.click('.toolGroups button:has-text("汉字练写")')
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
    assert page.is_visible('.toolGroups button:has-text("Math practice")[aria-expanded=true]')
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
