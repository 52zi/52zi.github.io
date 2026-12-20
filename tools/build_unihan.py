"""生成可直接从 file:// 加载的基本区汉字索引。"""
import hashlib
import io
import json
import unicodedata
import zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

VENDOR = Path(__file__).resolve().parents[1] / 'vendor'
SOURCE = 'https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip'
SOURCE_SHA256 = 'f7a48b2b545acfaa77b2d607ae28747404ce02baefee16396c5d2d7a8ef34b5e'
LICENSE_URL = 'https://www.unicode.org/license.txt'
LICENSE_SHA256 = 'e7a93b009565cfce55919a381437ac4db883e9da2126fa28b91d12732bc53d96'


def download(url, expected):
    with urlopen(url, timeout=60) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f'SHA-256 mismatch: {url}')
    return data


def parse(archive):
    fields = ('kRSUnicode', 'kTotalStrokes', 'kDefinition')
    entries = {}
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

    if len(entries) != 20992 or not all(r and n for r, n, _ in entries.values()):
        raise ValueError('Incomplete Unihan basic block')
    return entries


def build(vendor=VENDOR):
    raw = download(SOURCE, SOURCE_SHA256)
    license_text = download(LICENSE_URL, LICENSE_SHA256).decode('utf8')
    if 'UNICODE LICENSE' not in license_text.upper():
        raise ValueError('Unexpected Unicode license')
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        entries = parse(archive)
    data = json.dumps(entries, ensure_ascii=False, sort_keys=True, separators=(',\n', ':'))
    script = f'// {SOURCE} · Unicode License v3, see unihan.LICENSE\nconst Unihan = {data};\n'
    # 同盘暂存，下载、解析或写入临时文件失败时不修改现有字库。
    with TemporaryDirectory(dir=vendor) as folder:
        tmp = Path(folder)
        (tmp / 'unihan.LICENSE').write_bytes(license_text.encode('utf8'))
        (tmp / 'unihan.js').write_bytes(script.encode('utf8'))
        for name in ('unihan.LICENSE', 'unihan.js'):
            (tmp / name).replace(vendor / name)


if __name__ == '__main__':
    build()
