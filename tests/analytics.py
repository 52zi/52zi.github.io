"""模拟正式域，所有请求在本机响应；只测试本站统计配置，不执行第三方代码。"""
import os
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://moge.i-dz.com'


def check(browser, origin, path):
    page = browser.new_page(service_workers='block')
    external = []
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def respond(route):
        url = urlsplit(route.request.url)
        if f'{url.scheme}://{url.netloc}' != origin:
            payload = unquote(route.request.url + route.request.headers.get('referer', ''))
            if '测试文本甲乙' in payload or 'probe=private' in payload or route.request.post_data:
                errors.append('Unexpected data in external request')
            external.append((url.netloc, url.path, route.request.method))
            route.fulfill(status=200, content_type='text/javascript', body='')
            return
        file = (ROOT / (url.path[1:] or 'index.html')).resolve()
        if file.is_relative_to(ROOT) and file.is_file():
            route.fulfill(path=file)
        else:
            route.abort()

    page.route('**/*', respond)
    page.goto(origin + path + '?probe=private#test')
    if path == '/editor.html':
        page.fill('#source', '测试文本甲乙')
        page.check('#keepDrafts')
        page.wait_for_selector('#sheet svg')
    active = origin == SITE and path not in ('/learn.html','/markdown.html','/markdown-editor.html')
    expected = [['_setAutoEventTracking', False], ['_setAutoPageview', False],
                ['_trackPageview', path]] if active else []
    assert page.evaluate('window._hmt || []') == expected, (origin, path)
    assert external == ([('hm.baidu.com', '/hm.js', 'GET')] if active else []), external
    assert not errors, errors
    page.context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    for url in (ROOT / 'sitemap.txt').read_text('utf8').splitlines():
        check(browser, SITE, urlsplit(url).path)
    check(browser, 'http://127.0.0.1:8000', '/editor.html')
    browser.close()
    print('Analytics routing checks passed')
