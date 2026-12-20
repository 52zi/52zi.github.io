"""生成可直接从 file:// 加载的基本区汉字索引。"""
import io
import json
import unicodedata
import zipfile
from pathlib import Path
from urllib.request import urlopen

vendor = Path(__file__).resolve().parents[1] / 'vendor'
source = 'https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip'
fields = ('kRSUnicode', 'kTotalStrokes', 'kDefinition')
entries = {}
with urlopen(source, timeout=60) as response, zipfile.ZipFile(io.BytesIO(response.read())) as archive:
    for name in archive.namelist():
        with archive.open(name) as stream:
            for line in io.TextIOWrapper(stream, encoding='utf8'):
                if not line.startswith('U+'):
                    continue
                code, field, value = line.strip().split('\t', 2)
                cp = int(code[2:], 16)
                if field not in fields or not 0x4E00 <= cp <= 0x9FFF:
                    continue
                if field == 'kRSUnicode':
                    number = int(value.split('.')[0].rstrip("'"))
                    value = unicodedata.normalize('NFKC', chr(0x2EFF + number))
                elif field == 'kTotalStrokes':
                    value = int(value.split()[0])
                entries.setdefault(chr(cp), ['', 0, ''])[fields.index(field)] = value

assert len(entries) == 20992 and all(r and n for r, n, _ in entries.values())
with urlopen('https://www.unicode.org/license.txt', timeout=30) as response:
    license_text = response.read().decode('utf8')
assert 'UNICODE LICENSE' in license_text.upper()
(vendor / 'unihan.LICENSE').write_text(license_text, encoding='utf8')
data = json.dumps(entries, ensure_ascii=False, sort_keys=True, indent=None, separators=(',\n', ':'))
(vendor / 'unihan.js').write_text(f'// {source} · Unicode License v3, see unihan.LICENSE\nconst Unihan = {data};\n', encoding='utf8')
