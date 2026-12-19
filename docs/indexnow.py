"""网页发布后运行 python docs/indexnow.py index.html guide.html 通知搜索引擎。"""
import argparse
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parent.parent
HOST = '52zi.github.io'
BASE = f'https://{HOST}/'
KEY = 'adf760fd94634a759b1d249d822a331c'  # IndexNow 要求公开的所有权证明


def main():
    urls = [loc.text for loc in ElementTree.parse(ROOT / 'sitemap.xml').findall('.//{*}loc')]
    if not all(url.startswith(BASE) for url in urls):
        raise SystemExit('请核对站点地图与 HOST。')
    pages = {url[len(BASE):] or 'index.html': url for url in urls}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pages', nargs='+', choices=pages, help='仅选择已发布且有更新的页面')
    args = parser.parse_args()
    with urlopen(BASE + KEY + '.txt', timeout=20) as response:
        if response.read().strip() != KEY.encode():
            raise SystemExit('线上 IndexNow 验证文件不匹配。')
    selected = [pages[name] for name in dict.fromkeys(args.pages)]
    body = json.dumps({'host': HOST, 'key': KEY, 'urlList': selected}).encode()
    request = Request('https://api.indexnow.org/indexnow', data=body,
                      headers={'Content-Type': 'application/json; charset=utf-8'})
    try:
        with urlopen(request, timeout=30) as response:
            print('IndexNow HTTP', response.status, *selected, sep='\n')
    except HTTPError as error:
        raise SystemExit(f'IndexNow HTTP {error.code}: {error.read(500).decode(errors="replace")}') from error


if __name__ == '__main__':
    main()
