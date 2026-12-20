"""离线检查发布路径和生成页。只在临时目录中重建，避免覆盖工作区。"""
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://' + (ROOT / 'CNAME').read_text().strip() + '/'
errors = []
used = set()


def check(source, url):
    path = urlsplit(url)
    if path.scheme or path.netloc or not path.path:
        return
    name = unquote(path.path)
    target = (source.parent / name).resolve()
    if name.startswith('/') or not target.is_relative_to(ROOT) or not target.exists():
        errors.append(f'{source.name}: 无效相对路径 {url}')
        return
    # Windows 也要检查每级文件名，避免上传 Pages 后才出现大小写错误。
    current = source.parent
    for part in Path(name).parts:
        if part != '..' and part not in {p.name for p in current.iterdir()}:
            errors.append(f'{source.name}: 路径大小写错误 {url}')
            return
        current = current.parent if part == '..' else current / part
    if source.suffix == '.html':
        used.add(target)


class Links(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.canonical = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical.append(attrs.get('href'))
        for key in ('href', 'src'):
            if attrs.get(key):
                check(self.source, attrs[key])


def compare_pages():
    with TemporaryDirectory() as folder:
        tmp = Path(folder)
        (tmp / 'tools').mkdir()
        (tmp / 'docs').mkdir()
        shutil.copy(ROOT / 'editor.html', tmp)
        for doc in (ROOT / 'docs').glob('usage*.md'):
            shutil.copy(doc, tmp / 'docs')
        for script in ('build_guide.py', 'build_tools.py'):
            tool = shutil.copy(ROOT / 'tools' / script, tmp / 'tools')
            subprocess.run([sys.executable, tool], check=True, cwd=tmp)
        for generated in tmp.glob('*.html'):
            real = ROOT / generated.name
            if not real.exists() or real.read_text('utf8') != generated.read_text('utf8'):
                errors.append(f'{real.name}: 与生成器输出不同')


def main():
    urls = (ROOT / 'sitemap.txt').read_text('utf8').splitlines()
    xml = ElementTree.parse(ROOT / 'sitemap.xml')
    if sorted(urls) != sorted(n.text for n in xml.findall('.//{*}loc')) or len(set(urls)) != len(urls):
        errors.append('地图不一致或存在重复 URL')
    pages = set()
    for page in ROOT.glob('*.html'):
        if page.name.startswith(('google', 'baidu_verify_')):
            continue
        parser = Links(page)
        parser.feed(page.read_text('utf8'))
        expected = SITE + ('' if page.name == 'index.html' else page.name)
        pages.add(expected)
        if parser.canonical != [expected]:
            errors.append(f'{page.name}: canonical 应为 {expected}')
    if pages != set(urls):
        errors.append(f'页面与地图差异：{pages ^ set(urls)}')
    for file in (ROOT / 'assets').rglob('*.css'):
        for url in re.findall(r'''url\(['"]?([^'")]+)''', file.read_text('utf8')):
            check(file, url)
    for doc in [ROOT / 'README.md', *(ROOT / 'docs').rglob('*.md')]:
        for url in re.findall(r'\]\(([^)\s]+)\)', doc.read_text('utf8')):
            check(doc, url)
    for file in (ROOT / 'assets').rglob('*'):
        if file.suffix in ('.js', '.css') and file not in used:
            errors.append(f'页面未引用：{file.relative_to(ROOT)}')
    compare_pages()
    if errors:
        sys.exit('\n'.join(errors))
    print('PASS:', len(pages), 'pages, static links, sitemaps, generated HTML')


if __name__ == '__main__':
    main()
