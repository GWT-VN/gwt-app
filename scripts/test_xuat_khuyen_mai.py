"""python3 -m unittest scripts/test_xuat_khuyen_mai.py — script khuyến mại: token Google, bảng CTKM, tab lõi Facebook."""
import contextlib
import importlib.util
import io
import os
import shutil
import tempfile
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


# Tab "Lõi POU" (sheet "GE - Filter Promotion") giả theo đúng bố cục thật: đầu trang báo giá, hàng tiêu đề, dòng chỉ có tên
# máy (không số) mở nhóm, "Ghi chú:" + ô ghi chú, rồi phần giới thiệu công ty. Ô dạng số giữ nguyên chuỗi như sheet trả.
TIEU_DE_LOI = ["", "SẢN PHẨM", "TÊN LÕI LỌC", "HÌNH ẢNH LÕI", "TUỔI THỌ", "ĐVT", "GIÁ NIÊM YẾT (VAT)", "KHUYẾN MÃI", "GIÁ BÁN"]


def sheet_loi(tieu_de=TIEU_DE_LOI):
    return [[""] * 9, ["", "GIẢI PHÁP LỌC NƯỚC GE- THƯƠNG HIỆU MỸ 140 NĂM"], ["Công ty TNHH Công nghệ nước General"],
            [""], [""], ["", "*****"], [""],
            ["", "Trân trọng kính gửi: ", "", "Quý đối tác bán hàng", "", "", "", "\nSố: 02082024/BG/GWT-KH"],
            ["", "Chính sách chiết khấu:", "", "Lõi lọc cho máy lọc nước uống GE (POU)"], [""], list(tieu_de),
            ["", "", "Máy lọc nước để bàn CTS20", "", "", "", "", "", ""],
            ["", "", "Lõi PCF", "", "6-12 tháng", "Cái", "2,000,000", "25%", "1,500,000"],
            ["", "", "Lõi NF", "", "12-24 tháng", "Cái", "5,000,000", "30%", "3,500,000"],
            ["", "", "Máy lọc nước CTS10"],
            ["", "", "Bình gas mới", "", "", "cái", "1,200,000", "0%", "1,200,000"],
            [""], ["", "Ghi chú:"], ["", "Bảo trì và Hỗ trợ tiêu chuẩn 5 sao\n- Giá trên đã bao gồm VAT"], [""],
            ["NHỮNG TẬP ĐOÀN ĐANG SỬ DỤNG GIẢI PHÁP NƯỚC CỦA GENERAL ELECTRIC"]]


class LoiFacebook(unittest.TestCase):
    """Dũng chốt 2026-10-07: tab "Lõi POU" là chương trình lõi trên Facebook. Chép nguyên văn như bảng CTKM: nhãn = tiêu đề
    cột thật, giá trị = ô, ô trống bỏ; đầu trang báo giá và phần giới thiệu công ty không vào file."""

    def md(self, v=None):
        return xkm.dung_md_loi(v or sheet_loi(), "GE - Filter Promotion", "Lõi POU")

    def test_nhom_theo_may_moi_loi_mot_dong(self):
        md = self.md()
        dong = ["### Máy lọc nước để bàn CTS20",
                "- **Lõi PCF**: TUỔI THỌ: 6-12 tháng · ĐVT: Cái · GIÁ NIÊM YẾT (VAT): 2,000,000 · KHUYẾN MÃI: 25% · GIÁ BÁN: 1,500,000",
                "- **Lõi NF**: TUỔI THỌ: 12-24 tháng · ĐVT: Cái · GIÁ NIÊM YẾT (VAT): 5,000,000 · KHUYẾN MÃI: 30% · GIÁ BÁN: 3,500,000",
                "### Máy lọc nước CTS10",
                "- **Bình gas mới**: ĐVT: cái · GIÁ NIÊM YẾT (VAT): 1,200,000 · KHUYẾN MÃI: 0% · GIÁ BÁN: 1,200,000"]
        vi_tri = [md.index(d + "\n") for d in dong]
        self.assertEqual(vi_tri, sorted(vi_tri))

    def test_tieu_de_muc_ghi_nguon_va_nguoi_chot(self):
        md = self.md()
        self.assertTrue(md.startswith('## Chương trình lõi Facebook (sheet "GE - Filter Promotion", tab "Lõi POU")\n'))
        self.assertIn("Dũng chốt 2026-10-07", md)

    def test_ghi_chu_nguyen_van_bo_dau_trang_va_gioi_thieu(self):
        md = self.md()
        self.assertIn("Ghi chú: Bảo trì và Hỗ trợ tiêu chuẩn 5 sao / - Giá trên đã bao gồm VAT\n", md)
        for la in ["NHỮNG TẬP ĐOÀN", "Trân trọng", "02082024", "Công ty TNHH", "HÌNH ẢNH", "SẢN PHẨM", "*****"]:
            self.assertNotIn(la, md)

    def test_nhan_la_dung_ten_cot_trong_sheet(self):
        for l in [l for l in self.md().splitlines() if l.startswith("- **")]:
            for phan in l.split(": ", 1)[1].split(" · "):
                self.assertIn(phan.split(": ", 1)[0], TIEU_DE_LOI, phan)

    def test_cot_doi_cho_van_dung_cap(self):
        def doi(r):
            r = r + [""] * (9 - len(r))
            return r[:7] + [r[8], r[7]] + r[9:]
        v = [doi(r) if i >= 10 else r for i, r in enumerate(sheet_loi())]
        self.assertIn("KHUYẾN MÃI: 25% · GIÁ BÁN: 1,500,000", self.md(v))

    def test_khong_thay_hang_tieu_de_thi_bao_loi(self):
        with self.assertRaises(ValueError):
            self.md([r for r in sheet_loi() if "TÊN LÕI LỌC" not in r])

    def test_khong_co_dong_gia_nao_thi_bao_loi(self):
        with self.assertRaises(ValueError):
            self.md(sheet_loi()[:11])


class ChayChinh(unittest.TestCase):
    """Tab lõi nằm ở FILE KHÁC bảng CTKM: hỏng (mất quyền chia sẻ, đổi bố cục) thì bảng CTKM vẫn phải cập nhật."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.ra = self.tmp / "du-lieu" / "khuyen-mai.md"
        for p in (mock.patch.object(xkm, "GOC", self.tmp), mock.patch.object(xkm, "RA", self.ra)):
            p.start()
        self.addCleanup(mock.patch.stopall)
        self.addCleanup(shutil.rmtree, self.tmp)

    def chay(self, **gia):
        with mock.patch.object(xkm, "doc_sheet", **gia["sheet"]), mock.patch.object(xkm, "doc_loi", **gia["loi"]), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            xkm.main()

    def test_ca_hai_tab_ok_thi_co_ca_hai_muc(self):
        self.chay(sheet={"return_value": sheet_gia()}, loi={"return_value": ("GE - Filter Promotion", "Lõi POU", sheet_loi())})
        md = self.ra.read_text(encoding="utf-8")
        self.assertLess(md.index("## Tháng 10"), md.index("## Chương trình lõi Facebook"))
        self.assertIn("- **Lõi PCF**:", md)

    def test_tab_loi_hong_van_ghi_bang_ctkm(self):
        self.chay(sheet={"return_value": sheet_gia()}, loi={"side_effect": PermissionError("403")})
        md = self.ra.read_text(encoding="utf-8")
        self.assertIn("- **CTD50**:", md)
        self.assertIn("Chưa đọc được tab lõi", md)
        self.assertIn("PermissionError", (self.tmp / "logs" / "xuat-khuyen-mai.jsonl").read_text(encoding="utf-8"))

    def test_bang_ctkm_hong_thi_giu_file_cu(self):
        self.ra.parent.mkdir()
        self.ra.write_text("bản cũ", encoding="utf-8")
        with self.assertRaises(SystemExit):
            self.chay(sheet={"side_effect": RuntimeError("mạng")}, loi={"return_value": ("f", "t", sheet_loi())})
        self.assertEqual(self.ra.read_text(encoding="utf-8"), "bản cũ")


if __name__ == "__main__":
    unittest.main()
