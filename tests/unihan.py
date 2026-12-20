"""模拟上游响应，验证字库重建失败时仍能使用旧文件。"""
import hashlib
import io
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import build_unihan as unihan


class UnihanTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for name in ('unihan.LICENSE', 'unihan.js'):
            (self.root / name).write_bytes(b'original')

    def test_failed_refresh(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, 'w') as archive:
            archive.writestr('partial.txt', 'U+4E00\tkTotalStrokes\t1\n')
        partial = data.getvalue()
        notice = b'UNICODE LICENSE'
        with patch.object(unihan, 'SOURCE_SHA256', hashlib.sha256(partial).hexdigest()), \
             patch.object(unihan, 'LICENSE_SHA256', hashlib.sha256(notice).hexdigest()):
            for raw, license_data, error in [(b'changed', notice, 'Unihan.zip'),
                                             (partial, b'changed', 'license.txt'),
                                             (partial, notice, 'Incomplete')]:
                with self.subTest(error=error), patch.object(unihan, 'urlopen', side_effect=[
                        io.BytesIO(raw), io.BytesIO(license_data)]):
                    with self.assertRaisesRegex(ValueError, error):
                        unihan.build(self.root)
                    for name in ('unihan.LICENSE', 'unihan.js'):
                        self.assertEqual((self.root / name).read_bytes(), b'original')


if __name__ == '__main__':
    unittest.main()
