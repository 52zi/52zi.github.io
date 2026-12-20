"""提取 AnimCJK 中文字形中原笔顺库缺少的字，离线使用，不发送查询内容。"""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
from urllib.request import urlopen


VENDOR = Path(__file__).resolve().parents[1] / 'vendor'
REV = '5bcfadee2ecdea8f87bea22fef6985017b116191'
BLOBS = {'Hans': '0876a2f19575fa381028ad74d1797d53873f8b82',
         'Hant': '1a6542455aef82a4cc8d998c898642bcf0443de2'}


def build():
    dictionary = json.loads((VENDOR / 'unihan.js').read_text('utf-8').split('const Unihan = ')[1].strip().rstrip(';'))
    missing = set(dictionary) - set('山水木火田日月人')
    for file in (VENDOR / 'strokes').glob('??.js'):
        encoded = re.search(r'= "([^"]+)";', file.read_text('utf-8'))[1]
        missing.difference_update(json.loads(gzip.decompress(base64.b64decode(encoded))))
    extra = {}
    for variant, blob in BLOBS.items():
        url = f'https://raw.githubusercontent.com/parsimonhi/animCJK/{REV}/graphicsZh{variant}.txt'
        raw = urlopen(url, timeout=60).read()
        if hashlib.sha1(b'blob %d\0' % len(raw) + raw).hexdigest() != blob:
            raise ValueError(f'Unexpected source: {url}')
        for line in raw.splitlines():
            item = json.loads(line)
            c, strokes = item['character'], item['strokes']
            if c in missing and strokes and len(strokes) == dictionary[c][1]:
                if not all(re.fullmatch(r'[MmLlHhVvCcSsQqTtAaZz0-9., +\-]+', d) for d in strokes):
                    raise ValueError(c)
                extra.setdefault(c, strokes)
    assert len(extra['汙']) == 6
    folder = VENDOR / 'extra-strokes'
    folder.mkdir(exist_ok=True)
    notice = f'''/* AnimCJK graphicsZhHans/Hant, https://github.com/parsimonhi/animCJK/tree/{REV}
 * Copyright (C) 1999 Arphic Technology Co., Ltd. Arphic Public License (../ARPHICPL.TXT).
 * Freely redistributable, no warranty. Modified 2026-12-20: subset, ordered outlines only,
 * gzip/base64 shards. Rebuild with tools/build_extra_strokes.py. */
'''
    for bucket in range(16):
        key = f'{bucket:x}'
        values = {c: paths for c, paths in extra.items() if f'{ord(c) & 15:x}' == key}
        data = json.dumps(values, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()
        encoded = base64.b64encode(gzip.compress(data, mtime=0)).decode()
        script = f'(window.mogeStrokeChunks ||= {{}})["extra-{key}"] = "{encoded}";\n'
        (folder / f'{key}.js').write_bytes((notice + script).encode())
    index = 'window.mogeExtraChars = ' + json.dumps(''.join(sorted(extra)), ensure_ascii=False) + ';\n'
    (folder / 'index.js').write_bytes((notice + index).encode())
    print('Original:', len(dictionary) - len(missing), 'added:', len(extra), 'remaining:', len(missing) - len(extra))


if __name__ == '__main__':
    build()
