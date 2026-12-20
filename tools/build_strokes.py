"""从已校验的 hanzi-writer-data 2.0.1 压缩包生成独立的离线笔顺资源。"""
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import tarfile
from urllib.request import urlopen


VENDOR = Path(__file__).resolve().parent.parent / 'vendor'
URL = 'https://registry.npmjs.org/hanzi-writer-data/-/hanzi-writer-data-2.0.1.tgz'
INTEGRITY = 'nbQwM+MaryGoq7pBMIZLCd3lFq03nXuJuwku1+6UbjL58uU+9OULVcMkoNvNuJSoIV7f1bbPRfD4D/LQa5S7qg=='


def write_data(data):
    """默认八字单独提供；其余字按码点低八位均匀分片，保留离线脚本加载。"""
    notice = '''/* Hanzi Writer Data 2.0.1 / Make Me a Hanzi. Copyright (C) 1999 Arphic Technology Co., Ltd.
 * Arphic Public License (../ARPHICPL.TXT), freely redistributable, no warranty.
 * Modified 2026-12-19: ordered stroke outlines, common subset and gzip/base64 shards.
 * Rebuild with tools/build_strokes.py. Original path coordinates are unchanged. */
'''
    common = {c: data[c] for c in '山水木火田日月人'}
    shards = {f'{i:02x}': {} for i in range(256)}
    for char, paths in data.items():
        if char not in common:
            shards[f'{ord(char) & 255:02x}'][char] = paths
    folder = VENDOR / 'strokes'
    folder.mkdir(exist_ok=True)
    for key, values in shards.items():
        raw = json.dumps(values, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()
        encoded = base64.b64encode(gzip.compress(raw, compresslevel=6, mtime=0)).decode()
        script = f'(window.mogeStrokeChunks ||= {{}})["{key}"] = "{encoded}";\n'
        (folder / f'{key}.js').write_bytes((notice + script).encode())
    raw_common = json.dumps(common, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    (VENDOR / 'strokes.js').write_bytes((notice.replace('../ARPHICPL.TXT', 'ARPHICPL.TXT')
                                      + f'window.mogeStrokeCommon = {raw_common};\n').encode())
    # 全量内容摘要供回归比较；只改变打包方式，不改变字形或笔顺。
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()
    print(f'{len(data)} characters; content SHA256 {hashlib.sha256(raw).hexdigest()}')
    print(f'Common payload: {(VENDOR / "strokes.js").stat().st_size} bytes; 256 shards')


def build(archive):
    if hashlib.sha512(archive).digest() != base64.b64decode(INTEGRITY):
        raise ValueError('hanzi-writer-data archive does not match the published package')
    with tarfile.open(fileobj=io.BytesIO(archive)) as package:
        license_text = package.extractfile('package/ARPHICPL.TXT').read()
        data = {}
        for entry in package:
            match = re.fullmatch(r'package/(.)\.json', entry.name)
            if match:
                data[match[1]] = json.load(package.extractfile(entry))['strokes']
    (VENDOR / 'ARPHICPL.TXT').write_bytes(license_text)
    write_data(data)


if __name__ == '__main__':
    if sys.argv[1:] == ['--split-existing']:
        # 一次性迁移已校验的旧整包，不重复下载外部依赖。
        source = (VENDOR / 'strokes.js').read_text(encoding='utf-8')
        encoded = re.search(r'window\.mogeStrokeBundle = "([^"]+)";', source)
        if not encoded:
            raise ValueError('Expected the legacy monolithic bundle')
        write_data(json.loads(gzip.decompress(base64.b64decode(encoded[1]))))
    else:
        build(Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(URL, timeout=90).read())
