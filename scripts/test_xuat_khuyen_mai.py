"""python3 -m unittest scripts/test_xuat_khuyen_mai.py — đường dẫn token Google của script khuyến mại (Windows → Mac mini)."""
import importlib.util
import os
import unittest
from pathlib import Path
from unittest import mock

_spec = importlib.util.spec_from_file_location("xkm", Path(__file__).with_name("xuat-khuyen-mai.py"))
xkm = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(xkm)


class DuongToken(unittest.TestCase):
    def test_bien_moi_truong_thang(self):
        with mock.patch.dict(os.environ, {"BAP_GOOGLE_TOKEN": "/tmp/x.json"}):
            self.assertEqual(xkm.duong_token(), Path("/tmp/x.json"))

    def test_mac_mac_dinh_ngoai_thu_muc_bot(self):
        with mock.patch.dict(os.environ, {}, clear=True), mock.patch.object(xkm, "TOKEN_WINDOWS", Path("/khong/co.json")):
            p = xkm.duong_token()
            self.assertEqual(p, Path.home() / "Bots" / ".secrets" / "google-token-bap.json")
            self.assertNotIn(str(xkm.GOC), str(p))  # bot đọc được thư mục của nó → token phải nằm ngoài

    def test_windows_giu_nguyen_neu_co_file(self):
        with mock.patch.dict(os.environ, {}, clear=True), mock.patch.object(xkm, "TOKEN_WINDOWS", Path(__file__)):
            self.assertEqual(xkm.duong_token(), Path(__file__))


if __name__ == "__main__":
    unittest.main()
