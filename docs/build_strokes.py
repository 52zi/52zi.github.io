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
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()
    encoded = base64.b64encode(gzip.compress(raw, compresslevel=6, mtime=0)).decode()
    notice = '''/* Hanzi Writer Data 2.0.1 / Make Me a Hanzi. Copyright (C) 1999 Arphic Technology Co., Ltd.
 * Arphic Public License (ARPHICPL.TXT), freely redistributable under that license, no warranty.
 * Modified 2026-12-19 for Moge Zitie: retained ordered stroke outlines only, bundled as gzip/base64.
 * Rebuild with docs/build_strokes.py. Original path coordinates are unchanged. */
'''
    (VENDOR / 'ARPHICPL.TXT').write_bytes(license_text)
    (VENDOR / 'strokes.js').write_bytes((notice + f'window.mogeStrokeBundle = "{encoded}";\n').encode())
    print(f'{len(data)} characters, {len(encoded)} bytes encoded')


if __name__ == '__main__':
    build(Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(URL, timeout=90).read())
