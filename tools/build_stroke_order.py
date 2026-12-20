"""为缺少字形轮廓的字生成五类笔顺参考，离线使用。"""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import quote
from urllib.request import urlopen

VENDOR = Path(__file__).resolve().parents[1] / 'vendor'
REV = '8db2c1ce88b067fccf71e1aff4c0c8d35229f17f'
SOURCE = 'yefeijiang/Chinese-characters-code-table'
# 仅明确的品字形结构可复用原库部件，先上、再左下、最后右下。
TRIPLES = dict(zip('龘靐麤飝馫灥雥譶犇驫刕舙', '龍雷鹿飛香泉隹言牛馬刀舌', strict=True))


def fetch(name, digest):
    url = name if name.startswith('https://') else f'https://raw.githubusercontent.com/{SOURCE}/{REV}/{quote(name)}'
    for attempt in range(4):
        try:
            with urlopen(url, timeout=20) as response:
                data = response.read()
            break
        except OSError:
            if attempt == 3:
                raise
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(url)
    return data


def build_components(codes, outlines, targets):
    # 优先使用完整部件，最多向下拆三层；每层均需核对整字码。
    rev = '86b4d16159f0079437870408f0ca186e529015db'
    ids = fetch(f'https://raw.githubusercontent.com/cjkvi/cjkvi-ids/{rev}/ids.txt',
                'bfc70a8c09f9f5616ebf0543bd6681e67314e9f7ae2307e5ae8c6f15bdc5c6a6')
    license_text = fetch('https://raw.githubusercontent.com/spdx/license-list-data/main/text/GPL-2.0-only.txt',
                         'aaf135472f81c5b4a0dca9367e5bb5e9750032b5bebe5442b36e4c0a47430df3')
    candidates = {}
    for line in ids.decode().splitlines():
        fields = line.split('\t')
        if len(fields) < 3 or fields[1] not in targets:
            continue
        c = fields[1]
        options = [s.split('[')[0] for s in fields[2:] if '[' not in s or 'G' in s.partition('[')[2]]
        if len(options) == 1 and re.fullmatch('[⿰⿱]..|[⿲⿳]...|⿴囗.|⿺冘水', options[0]):
            candidates[c] = options[0]

    def expand(c, depth):
        if c not in codes:
            return None
        if outlines.get(c) == len(codes[c]):
            return c
        if not depth or c not in candidates:
            return None
        op, *children = candidates[c]
        leaves = [expand(p, depth-1) for p in children]
        if not all(leaves):
            return None
        sequence = ''.join(codes[p] for p in children)
        if op == '⿴':
            sequence = '25' + codes[children[1]] + '1'
        if sequence == codes[c]:
            return op + ''.join(leaves)

    parts = {c:s for c in candidates if (s := expand(c, 3))}
    assert parts.get('沊') == '⿺冘水' and codes['沊'] == '45352534'
    notice = f'''/* Copyright (c) 2014-2017 CJKVI Database, based on CHISE IDS Database.
 * https://github.com/cjkvi/cjkvi-ids/tree/{rev}
 * GPL v2, see component-ids.LICENSE. No warranty. Modified 2026-12-20:
 * selected IDS records for offline diagrams, see tools/build_stroke_order.py. */
'''
    data = json.dumps(parts, ensure_ascii=False, indent=1)
    (VENDOR / 'component-ids.LICENSE').write_bytes(license_text)
    (VENDOR / 'component-ids.js').write_bytes((notice + 'window.mogeComponents = ' + data + ';\n').encode())
    for op in '⿰⿱⿴⿲⿳⿺':
        group = [(c,s) for c,s in parts.items() if s.startswith(op)]
        print(op, len(group), group[:6])


def build():
    dictionary = json.loads((VENDOR / 'unihan.js').read_text('utf8').split('const Unihan = ')[1].strip().rstrip(';'))
    original = {}
    for file in (VENDOR / 'strokes').glob('??.js'):
        encoded = re.search(r'= "([^"]+)";', file.read_text('utf8'))[1]
        original.update(json.loads(gzip.decompress(base64.b64decode(encoded))))
    extra = (VENDOR / 'extra-strokes/index.js').read_text('utf8').split('window.mogeExtraChars = ')[1]
    missing = set(dictionary) - set('山水木火田日月人') - original.keys() - set(json.loads(extra.strip().rstrip(';')))
    triples = {c: part for c, part in TRIPLES.items() if c in missing and len(original[part])*3 == dictionary[c][1]}
    table = fetch('全部汉字码表.TXT', 'aad4a117716650b15cbd49479c3872b7bc6a7317e0c88b551a846fa1fe3d65b9')
    license_text = fetch('LICENSE', 'b14a26387776b035c5be779661f0fa4cd8851b7577bf81a5f1c608f44903f979').decode()
    codes = {}
    for line in table.decode('gb18030').splitlines():
        if not line or line[0] not in dictionary:
            continue
        c, code = line[0], line.split()[-1]
        if re.fullmatch('[1-5]+', code) and len(code) == dictionary[c][1] and f'{ord(c):04X}' in line.split():
            codes[c] = code
    targets = {c: code for c,code in codes.items() if c in missing and c not in triples}
    outlines = {c:len(paths) for c,paths in original.items()}
    outlines.update({c:dictionary[c][1] for c in '山水木火田日月人'})
    build_components(codes, outlines, targets)
    codes = targets
    data = json.dumps(dict(triples=triples, codes=codes), ensure_ascii=False, separators=(',', ':'))
    notice = f'/* https://github.com/{SOURCE}/tree/{REV} (subset: five stroke categories)\n{license_text}*/\n'
    (VENDOR / 'stroke-order.js').write_bytes((notice + 'window.mogeOrder = ' + data + ';\n').encode())
    rest = missing - triples.keys() - codes.keys()
    print('Outlines:', len(dictionary)-len(missing), 'compositions:', len(triples), 'codes:', len(codes), 'missing:', len(rest))
    print(''.join(sorted(rest)))


if __name__ == '__main__':
    build()
