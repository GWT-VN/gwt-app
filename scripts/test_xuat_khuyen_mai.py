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


# Sheet giả theo đúng bố cục thật (hàng 4 = cột chung + "Tháng N", hàng 5 = cột trong khối tháng, dữ liệu từ hàng 7).
H5_THANG = ["% Giảm", "Giá sau KM", "Giá KH thấy — voucher riêng (đ)", "Phí cố định (đ)", "Phí xử lý GD (đ)",
            "Hoa hồng Hannah (đ) — mức trần", "Thực nhận (đ)", "Giá trị quà (đ)", "Mô tả quà tặng", "Tổng giá trị (đ)", "%Saving"]
H4 = ["Giá niêm yết", "Giá Shopee", "Kênh", "Chương trình", "Sản phẩm", "Loại CT", "Tháng 10"] + [""] * 10
H5 = [""] * 6 + H5_THANG


def sheet_gia():
    v = [["TRACKING"], ["Cơ chế giá: ..."], ["HƯỚNG DẪN"], H4, H5, ["Tỷ lệ"] + [""] * 16]
    v.append(["19,950,000 đ", "", "Facebook", "GWT", "CTD50", "CT tháng",
              "15%", "16,957,500 đ", "", "", "", "", "", "8,500,000 đ", "01 Lõi lọc CFNC", "28,450,000 đ", "40.4%"])
    v.append(["19,950,000 đ", "", "Shopee", "GWT", "CTD50", "Ngày thường",
              "10%", "20,648,250 đ", "20.448.250 đ", "2,271,308 đ", "1,238,895 đ", "", "17,082,347 đ", "", "Thu phí lắp đặt 500.000đ", "22,942,500 đ", "10.0%"])
    return v


class ChiChepNguyenVan(unittest.TestCase):
    """Dũng chốt 2026-10-05: đây là tra cứu NỘI BỘ — file chỉ được mang chữ/số có trong sheet. Bản cũ tự thêm câu
    "FB chỉ gửi khách qua tin nhắn riêng" (sheet không có), tự đổi nhãn quà thành "lưu ý (khách trả)", tự tính giá Shopee."""

    def setUp(self):
        v = sheet_gia()
        chung, khoi, _ = xkm.tach(v)
        self.md = xkm.dung_md(v, chung, khoi)

    def test_khong_co_cau_tu_them(self):
        for bia in ["tin nhắn riêng", "công khai", "1,15", "khách trả", "giá gốc Shopee"]:
            self.assertNotIn(bia, self.md)

    def test_nhan_la_dung_ten_cot_trong_sheet(self):
        dong = [l for l in self.md.splitlines() if l.startswith("- **")]
        self.assertEqual(len(dong), 2)
        nhan_hop_le = set(H4) | set(H5_THANG)
        for l in dong:
            for phan in l.split(": ", 1)[1].split(" · "):
                self.assertIn(phan.split(": ", 1)[0], nhan_hop_le, phan)

    def test_gia_tri_nguyen_van_va_khong_tu_tinh(self):
        self.assertIn("Mô tả quà tặng: Thu phí lắp đặt 500.000đ", self.md)
        self.assertIn("Giá KH thấy — voucher riêng (đ): 20.448.250 đ", self.md)
        self.assertNotIn("Giá Shopee:", self.md)  # ô trống → không hiện, không tự tính

    def test_khong_lo_cot_phi_va_thuc_nhan(self):
        for so in ["2,271,308", "1,238,895", "17,082,347"]:
            self.assertNotIn(so, self.md)


if __name__ == "__main__":
    unittest.main()
