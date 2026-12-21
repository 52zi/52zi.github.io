"""从 npm pack katex@0.19.1 markdown-it@15.2.0 --ignore-scripts 的输出目录提取离线资源。"""
from pathlib import Path
import re
import sys
import tarfile

vendor = Path(__file__).resolve().parents[1] / 'vendor'
for name, version, files in [
    ('markdown-it', '15.2.0', ['dist/browser/markdown-it.umd.min.js']),
    ('katex', '0.19.1', ['dist/katex.min.css', 'dist/katex.min.js']),
]:
    with tarfile.open(Path(sys.argv[1]) / f'{name}-{version}.tgz') as package:
        for item in package:
            path = item.name.removeprefix('package/')
            if not item.isfile() or '..' in Path(path).parts or '\\' in path:
                continue
            if path == 'LICENSE' or path in files or (name == 'katex' and path.startswith('dist/fonts/') and path.endswith('.woff2')):
                target = vendor / name / path
                target.parent.mkdir(exist_ok=True, parents=True)
                data = package.extractfile(item).read()
                if path.endswith('.css'):
                    # 只分发 WOFF2，去掉未打包的旧格式回退地址。
                    data = re.sub(rb',url\(fonts/[^)]+\.(?:woff|ttf)\) format\("[^"]+"\)', b'', data)
                    fonts = re.findall(rb'url\(([^)]+)\)', data)
                    if len(fonts) != 20 or not all(f.endswith(b'.woff2') for f in fonts):
                        raise ValueError('Unexpected KaTeX font list')
                target.write_bytes(data)

dist = vendor / 'katex/dist'
for font in fonts:
    if not (dist / font.decode()).is_file():
        raise FileNotFoundError(font)
