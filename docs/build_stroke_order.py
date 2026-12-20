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
    url = f'https://raw.githubusercontent.com/{SOURCE}/{REV}/{quote(name)}'
    data = urlopen(url, timeout=45).read()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(url)
    return data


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
        if not line or line[0] not in missing or line[0] in triples:
            continue
        c, code = line[0], line.split()[-1]
        if re.fullmatch('[1-5]+', code) and len(code) == dictionary[c][1] and f'{ord(c):04X}' in line.split():
            codes[c] = code
    data = json.dumps(dict(triples=triples, codes=codes), ensure_ascii=False, separators=(',', ':'))
    notice = f'/* https://github.com/{SOURCE}/tree/{REV} (subset: five stroke categories)\n{license_text}*/\n'
    (VENDOR / 'stroke-order.js').write_bytes((notice + 'window.mogeOrder = ' + data + ';\n').encode())
    rest = missing - triples.keys() - codes.keys()
    print('Outlines:', len(dictionary)-len(missing), 'compositions:', len(triples), 'codes:', len(codes), 'missing:', len(rest))
    print(''.join(sorted(rest)))


if __name__ == '__main__':
    build()
