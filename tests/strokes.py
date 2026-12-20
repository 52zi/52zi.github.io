"""笔顺专项回归与冷启动测量：python tests/strokes.py [--network]。"""
import base64
import gzip
import hashlib
import json
import os
import re
import subprocess
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree
from pathlib import Path
import sys
import time

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def original(name):
    revision = os.environ.get('STROKE_BASELINE_REF', '7b08d38e15bc001939f47da53c9df3fb5e7582df')
    return subprocess.check_output(['git', 'show', f'{revision}:{name}'], cwd=ROOT)


def check_data():
    # 对全部 9574 字逐路径比较，避免仅凭几个截图声称打包无损。
    common = (ROOT / 'vendor/strokes.js').read_text(encoding='utf-8')
    actual = json.loads(common.split('window.mogeStrokeCommon = ')[1].rstrip(';\n'))
    for file in (ROOT / 'vendor/strokes').glob('*.js'):
        payload = re.search(r'= "([^"]+)";', file.read_text(encoding='utf-8'))[1]
        values = json.loads(gzip.decompress(base64.b64decode(payload)))
        assert all(f'{ord(c) & 255:02x}' == file.stem for c in values)
        assert not actual.keys() & values.keys()
        actual.update(values)
    # 来自迁移前整包的规范化摘要；常规回归无需 Git 历史或网络。
    raw = json.dumps(actual, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()
    assert len(actual) == 9574
    assert hashlib.sha256(raw).hexdigest() == '008644cd3dab22b59f2c4ab353283480139e1c28914e8add85092a65227a34ba'
    print('PASS: full dataset matches original digest (9574 characters)')


def wait_ready(page):
    page.wait_for_function('Practice.ready(document.querySelector("#source").value) && !document.querySelector("#print").disabled')


def check_behavior(page, resources):
    page.fill('#source', '木')
    wait_ready(page)
    assert page.locator('#sheet path[transform]').count() == 14
    assert page.locator('#sheet path[fill="#e99791"]').count() == 4
    # 实际导出，保持旧绘图层的单笔路径、描红色和 PNG 编码。
    for fmt in ('svg', 'png'):
        page.click('#download')
        with page.expect_download() as event:
            page.click('#' + fmt)
        data = event.value.path().read_bytes()
        if fmt == 'svg':
            paths = ElementTree.fromstring(data).findall('.//{*}path[@transform]')
            assert len(paths) == 14 and paths[0].get('d') == paths[4].get('d')
        else:
            assert data.startswith(b'\x89PNG\r\n\x1a\n')
    page.fill('#source', '想𠀀')
    wait_ready(page)
    assert '𠀀' in page.inner_text('#strokeStatus')
    assert page.evaluate('Practice.paths["想"].length') == 13
    count = len(resources)
    page.evaluate('Promise.all([Practice.load("想想𠀀"),Practice.load("想𠀀")])')
    assert len(resources) == count

    # 两个并发调用共享同一未加载分片；成功后重复输入不再请求。
    page.evaluate('Promise.all([Practice.load("鑫"),Practice.load("鑫鑫")])')
    assert sum(f'/vendor/strokes/{ord("鑫") & 255:02x}.js' in url for url in resources) == 1
    # 模拟片加载失败，用户仍能导出普通范字；重试期间禁止导出未完成的笔顺。
    page.evaluate('''() => {
      const append = document.head.append.bind(document.head);
      document.head.append = script => {
        document.head.append = append;
        queueMicrotask(() => script.onerror());
      };
    }''')
    page.fill('#source', '龘')
    page.wait_for_selector('#retryStrokes')
    assert page.is_enabled('#print') and '龘' in page.inner_text('#sheet')
    assert page.evaluate('''() => {
      document.querySelector('#retryStrokes').click();
      return document.querySelector('#print').disabled;
    }''')
    wait_ready(page)
    assert page.is_hidden('#retryStrokes')

    # 人工延迟一次片请求，在完成前切换输入/练习，旧结果不得污染当前状态。
    page.evaluate('''() => {
      const append = document.head.append.bind(document.head);
      document.head.append = script => {
        document.head.append = append;
        window.finishStrokeRequest = () => append(script);
      };
    }''')
    page.fill('#source', '赢')
    page.wait_for_function('typeof window.finishStrokeRequest === "function"')
    page.fill('#source', '木')
    wait_ready(page)
    page.click('[data-variant=names]')
    page.fill('#source', '测试姓名')
    page.evaluate('finishStrokeRequest()')
    page.wait_for_function('Practice.ready("赢")')
    assert page.input_value('#source') == '测试姓名' and page.is_enabled('#print')
    page.click('[data-variant=strokes]')
    wait_ready(page)
    assert page.input_value('#source') == '木'
    assert page.locator('#sheet path[transform]').count() == 14
    # 补充轮廓用于逐笔纸；部件示意只在播放器里展示。
    page.fill('#source', '汙沊')
    wait_ready(page)
    assert page.locator('#sheet [data-glyph="汙"]').count() == 7
    assert '沊' in page.inner_text('#strokeStatus') and '汙' not in page.inner_text('#strokeStatus')
    page.locator('#sheet [data-glyph="汙"]').nth(1).click()
    page.wait_for_selector('#glyph svg[aria-label="汙"]')
    assert page.locator('#glyph path').count() == 6
    page.click('#previousStroke')
    assert page.inner_text('#progress') == '5 / 6 笔'
    page.select_option('#strokeSpeed', '2')
    page.click('#play')
    page.wait_for_selector('#progress:has-text("6 / 6 笔")')
    page.keyboard.press('Escape')
    page.locator('#sheet [data-glyph="沊"]').press('Enter')
    page.wait_for_selector('#glyph svg[aria-label="沊"]')
    assert '部件组合示意' in page.inner_text('#orderHint')
    page.click('#strokeDialog form button')
    assert page.input_value('#source') == '汙沊'
    # 长输入仍只画当前页；已有缓存的字不重复传输。
    page.fill('#source', '木' * 7 + '想')
    wait_ready(page)
    assert page.inner_text('#pageNum') == '1 / 2'
    assert not [url for url in resources if url.startswith('http')]
    print('PASS: new characters, missing glyph, deduplication, retry, stale requests, SVG/PNG, pagination')


def benchmark_network(browser):
    # 旧页引用根目录的脚本和样式，不能混入当前版本或把 404 当成提速。
    html = original('editor.html')
    names = re.findall(r'(?:src|href)="([\w./-]+\.(?:js|css|svg))', html.decode())
    names.append('vendor/strokes.js')  # 旧版在选择笔顺模式后动态加载。
    baseline = {name: original(name) for name in names}
    baseline['editor.html'] = html
    for css in names:
        if css.endswith('.css'):
            for font in re.findall(r'url\((vendor/[^)]+)\)', baseline[css].decode()):
                baseline[font] = original(font)

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(ROOT), **kwargs)

        def log_message(self, *args):
            pass

        def do_GET(self):
            path = urlsplit(self.path).path
            if path.startswith('/baseline/'):
                name = path.removeprefix('/baseline/')
                if name in baseline:
                    body = baseline[name]
                    self.send_response(200)
                    self.send_header('Content-Type', self.guess_type(name))
                    self.send_header('Content-Length', str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                self.send_error(404)
                return
            super().do_GET()

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        for prefix in ('baseline/', ''):
            context = browser.new_context()
            page = context.new_page()
            client = context.new_cdp_session(page)
            client.send('Network.enable')
            client.send('Network.emulateNetworkConditions', {
                'offline': False, 'latency': 80, 'downloadThroughput': 625000,
                'uploadThroughput': 625000})
            start = time.perf_counter()
            page.goto(f'http://127.0.0.1:{server.server_port}/{prefix}editor.html?type=strokes')
            page.wait_for_function('Practice.paths && document.querySelector("#sheet path[transform]")', timeout=60000)
            print(f'5 Mbps / 80 ms, {prefix or "optimized"}: {time.perf_counter()-start:.3f}s')
            context.close()
    finally:
        server.shutdown()
        server.server_close()


def run():
    check_data()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_EXECUTABLE') or None)
        try:
            page = browser.new_page(offline=True)
            errors, resources = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('request', lambda request: resources.append(request.url))
            started = time.perf_counter()
            page.goto((ROOT / 'editor.html').as_uri() + '?type=strokes')
            page.wait_for_function('Practice.paths && document.querySelector("#sheet path[transform]")', timeout=60000)
            elapsed = time.perf_counter() - started
            files = [ROOT / 'vendor' / unquote(url.split('/vendor/')[1].split('?')[0])
                     for url in resources if '/vendor/strokes' in url]
            print(json.dumps({'cold_seconds': round(elapsed, 3), 'stroke_requests': len(files),
                              'stroke_bytes': sum(p.stat().st_size for p in files),
                              'loaded_characters': page.evaluate('Object.keys(Practice.paths).length')}, indent=2))
            check_behavior(page, resources)
            assert not errors, errors
            if '--network' in sys.argv:
                benchmark_network(browser)
        finally:
            browser.close()


if __name__ == '__main__':
    run()
