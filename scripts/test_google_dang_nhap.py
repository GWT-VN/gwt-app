"""python3 -m unittest scripts/test_google_dang_nhap.py — đăng nhập Google ai@gwt.vn cho Bắp (chỉ thư viện chuẩn)."""
import importlib.util
import json
import unittest
from pathlib import Path
from urllib.parse import urlparse, parse_qs

_spec = importlib.util.spec_from_file_location("gdn", Path(__file__).with_name("google-dang-nhap.py"))
gdn = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gdn)

CLIENT = {"installed": {"client_id": "CID.apps.googleusercontent.com", "client_secret": "CSEC",
                        "token_uri": "https://oauth2.googleapis.com/token"}}


class DangNhap(unittest.TestCase):
    def test_doc_client_ca_hai_dang(self):
        self.assertEqual(gdn.doc_client(CLIENT)["client_id"], "CID.apps.googleusercontent.com")
        self.assertEqual(gdn.doc_client({"web": {"client_id": "W", "client_secret": "S"}})["client_id"], "W")
        with self.assertRaises(ValueError):
            gdn.doc_client({"x": 1})

    def test_link_xin_quyen_chi_doc_offline_consent(self):
        q = parse_qs(urlparse(gdn.link_dang_nhap(gdn.doc_client(CLIENT), "http://localhost:8765", "ST")).query)
        self.assertEqual(q["scope"], ["https://www.googleapis.com/auth/spreadsheets.readonly"])
        self.assertEqual(q["access_type"], ["offline"])   # phải có refresh_token
        self.assertEqual(q["prompt"], ["consent"])        # ép Google trả refresh_token kể cả lần 2
        self.assertEqual(q["state"], ["ST"])
        self.assertEqual(q["login_hint"], ["ai@gwt.vn"])

    def test_tach_code_kiem_state(self):
        self.assertEqual(gdn.tach_code("http://localhost:8765/?state=ST&code=4/abc&scope=x", "ST"), "4/abc")
        with self.assertRaises(ValueError):
            gdn.tach_code("http://localhost:8765/?state=KHAC&code=4/abc", "ST")   # chống dán nhầm/giả mạo
        with self.assertRaises(ValueError):
            gdn.tach_code("http://localhost:8765/?error=access_denied&state=ST", "ST")

    def test_ra_authorized_user_dung_cho_ca_python_lan_node(self):
        t = gdn.ra_token(gdn.doc_client(CLIENT), {"access_token": "A", "refresh_token": "R", "expires_in": 3599})
        self.assertEqual(t["type"], "authorized_user")
        self.assertEqual((t["client_id"], t["client_secret"], t["refresh_token"]), ("CID.apps.googleusercontent.com", "CSEC", "R"))
        self.assertEqual(t["token_uri"], "https://oauth2.googleapis.com/token")
        with self.assertRaises(ValueError):
            gdn.ra_token(gdn.doc_client(CLIENT), {"access_token": "A"})   # thiếu refresh_token = vô dụng cho bot


if __name__ == "__main__":
    unittest.main()
