"""核验 npm pack --ignore-scripts 的离线包，只提取已选脚本、图标和许可。"""
from pathlib import Path
import base64
import hashlib
import sys
import tarfile

vendor = Path(__file__).resolve().parents[1] / 'vendor'
out = vendor / 'md-extra'
out.mkdir(exist_ok=True)
scripts = []
packages = {
    'papaparse-5.5.3': '5QvjGxYVjxO59MGU2lHVYpRWBBtKHnlIAcSe1uNFCkkptUh63NFRj0FJQm7nR67puEruUci/ZkjmEFrjCAyP4A==',
    'markdown-it-footnote-4.0.0': 'WYJ7urf+khJYl3DqofQpYfEYkZKbmXmwxQV8c8mO/hGIhgZ1wOe7R4HLFNwqx7TjILbnC98fuyeSsin19JdFcQ==',
    'markdown-it-mark-4.0.0': 'YLhzaOsU9THO/cal0lUjfMjrqSMPjjyjChYM7oyj4DnyaXEzA8gnW6cVJeyCrCVeyesrY2PlEdUYJSPFYL4Nkg==',
    'markdown-it-ins-4.0.0': 'sWbjK2DprrkINE4oYDhHdCijGT+MIDhEupjSHLXe5UXeVr5qmVxs/nTUVtgi0Oh/qtF+QKV0tNWDhQBEPxiMew==',
    'markdown-it-sub-2.0.0': 'iCBKgwCkfQBRg2vApy9vx1C1Tu6D8XYo8NvevI3OlwzBRmiMtsJ2sXupBgEA7PPxiDwNni3qIUkhZ6j5wofDUA==',
    'markdown-it-sup-2.0.0': '5VgmdKlkBd8sgXuoDoxMpiU+BiEt3I49GItBzzw7Mxq9CxvnhE/k09HFli09zgfFDRixDQDfDxi0mgBCXtaTvA==',
    'highlightjs-cdn-assets-11.11.1': 'VEPdHzwelZ12hEX18BHduqxMZGolcUsrbeokHYxOUIm8X2+M7nx5QPtPeQgRxR9XjhdLv4/7DD5BWOlSrJ3k7Q==',
    'dagrejs-dagre-1.1.5': 'Ghgrh08s12DCL5SeiR6AoyE80mQELTWhJBRmXfFoqDiFkR458vPEdgTbbjA0T+9ETNxUblnD0QW55tfdvi5pjQ==',
    'lucide-static-0.468.0': 'JvpWui2umxRyEVMoETfMzb+qKqibV/sdoqJbKmW1JLdkuhXluJKoO6NqCbvCK/vAbUuH5bTEFD4T6uECsrNcnA==',
}
for version, digest in packages.items():
    path = Path(sys.argv[1]) / (version + '.tgz')
    if hashlib.sha512(path.read_bytes()).digest() != base64.b64decode(digest):
        raise ValueError(version)
    name = version.rsplit('-', 1)[0]
    with tarfile.open(path) as archive:
        if name == 'lucide-static':
            for icon in ('settings-2 undo-2 redo-2 list-checks highlighter underline superscript subscript minus indent-increase indent-decrease eraser workflow file-plus copy clipboard-list download ellipsis '
                         'align-left align-center align-right between-horizontal-end between-vertical-end image sigma file-question').split():
                (vendor/'lucide/icons'/f'{icon}.svg').write_bytes(archive.extractfile(f'package/icons/{icon}.svg').read())
            continue
        (out/(version+'.LICENSE')).write_bytes(archive.extractfile('package/LICENSE').read().rstrip()+b'\n')
        entry = {'papaparse':'papaparse.min.js','highlightjs-cdn-assets':'highlight.min.js', 'dagrejs-dagre':'dist/dagre.min.js'}.get(name, f'dist/{name}.min.js')
        scripts.append(archive.extractfile('package/'+entry).read().rstrip())
(out/'plugins.js').write_bytes(b'\n;\n'.join(scripts)+b'\n')
