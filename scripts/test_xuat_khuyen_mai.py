"""python3 -m unittest scripts/test_xuat_khuyen_mai.py — script khuyến mại: token Google, plan artifact, tab lõi Facebook."""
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


# gia-plan.json giả theo đúng bố cục shopee/xuat-plan.mjs xuất từ artifact "Bảng giá Shopee – Facebook".
def plan_gia():
    may = dict(ma="CTD50", khach=14390000, nhan=12935211, nhan_aff=10611432, goc_shopee=22942500, giam=30, hannah_giam=32,
               hannah_ct="Daily live", hannah_khach=13910000, fb_goc=19950000, fb_giam=15, fb_gia=16957500,
               qua="Tổng giá trị 28.450.000đ\n• 01 lõi CFNC (3.000.000đ)", ghi_chu="")
    return {"nguon": 'artifact "Bảng giá Shopee – Facebook"', "cap_nhat": "2026-10-27",
            "may": [dict(may, dip="Ngày thường", trang_thai="ok", ghi_chu="đã đúng"),
                    dict(may, dip="Ngày đôi", giam=34, khach=13150000, trang_thai="pending", ghi_chu="chưa cài")],
            "loi": [dict(may="B04", loi="NF", khach=1643460, nhan=1530430, goc_shopee=2100000, giam=9, sau_km=1911000,
                         fb_gia=1575000, trang_thai="change", ghi_chu="chưa kiểm trên app")]}


class TuPlanArtifact(unittest.TestCase):
    """Dũng chốt 2026-11-17: giá khuyến mại lấy từ artifact (qua shopee/gia-plan.json), sheet Tracking CTKM thôi cập nhật.
    File chỉ mang cột KHÁCH THẤY; số thực nhận / affiliate / Hannah thực nhận không được vào (Bắp đọc file này)."""

    def setUp(self):
        self.md = xkm.dung_md_plan(plan_gia())

    def test_ghi_nguon_va_ngay_plan(self):
        self.assertIn('artifact "Bảng giá Shopee – Facebook"', self.md)
        self.assertIn("27/10/2026", self.md)

    def test_moi_dip_mot_dong_co_shopee_va_hannah(self):
        d = [l for l in self.md.splitlines() if l.startswith("- **Ngày thường**")]
        self.assertEqual(len(d), 1)
        for phan in ["giá gốc 22.942.500 đ", "giảm 30%", "khách trả 14.390.000 đ", "Hannah Olala (Daily live)", "giảm 32%",
                     "khách trả 13.910.000 đ"]:
            self.assertIn(phan, d[0])

    def test_trang_thai_noi_ro_chua_cai(self):
        self.assertIn("đã cài trên Shopee (đã đúng)", self.md)
        doi = [l for l in self.md.splitlines() if l.startswith("- **Ngày đôi**")][0]
        self.assertTrue(doi.endswith("trạng thái: chưa cài"), doi)  # ghi chú trùng nhãn thì không lặp lại trong ngoặc

    def test_facebook_va_qua_ghi_mot_lan_moi_may(self):
        self.assertEqual(self.md.count("Facebook: giá gốc 19.950.000 đ · giảm 15% · giá bán 16.957.500 đ"), 1)
        self.assertEqual(self.md.count("01 lõi CFNC (3.000.000đ)"), 1)

    def test_loi_shopee(self):
        self.assertIn("- **NF**: giá gốc 2.100.000 đ · giảm 9% · giá sau KM 1.911.000 đ · khách trả 1.643.460 đ"
                      " · giá FB 1.575.000 đ · trạng thái: đang đổi (chưa kiểm trên app)", self.md)

    def test_khong_lo_so_thuc_nhan(self):
        for so in ["12.935.211", "10.611.432", "1.530.430", "12935211", "1530430"]:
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
        with mock.patch.object(xkm, "doc_plan", **gia["sheet"]), mock.patch.object(xkm, "doc_loi", **gia["loi"]), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            xkm.main()

    def test_ca_hai_tab_ok_thi_co_ca_hai_muc(self):
        self.chay(sheet={"return_value": plan_gia()}, loi={"return_value": ("GE - Filter Promotion", "Lõi POU", sheet_loi())})
        md = self.ra.read_text(encoding="utf-8")
        self.assertLess(md.index("## Máy lọc nước"), md.index("## Chương trình lõi Facebook"))
        self.assertIn("- **Lõi PCF**:", md)

    def test_tab_loi_hong_van_ghi_bang_ctkm(self):
        self.chay(sheet={"return_value": plan_gia()}, loi={"side_effect": PermissionError("403")})
        md = self.ra.read_text(encoding="utf-8")
        self.assertIn("### CTD50", md)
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
