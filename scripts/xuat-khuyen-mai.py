"""Xuất khuyến mại từ Google Sheet "Tracking CTKM" ra du-lieu/khuyen-mai.md cho bot Bắp đọc.

Bot KHÔNG cầm quyền Google: script này chạy theo lịch (launchd trên Mac mini), đọc sheet CHỈ ĐỌC bằng token ai@gwt.vn, chỉ giữ cột KHÁCH THẤY theo DANH SÁCH TRẮNG (cột lạ/mới, phí sàn, thực nhận, hoa hồng đều bị bỏ).
Tìm khối tháng theo tiêu đề hàng 4 và cột theo tên hàng 5 (người dùng hay sắp lại cột). Lỗi → giữ file cũ, ghi logs/.

Chạy (Mac mini): .venv/bin/python scripts/xuat-khuyen-mai.py   (launchd gọi mỗi 2 giờ, xem mac/cai-launchd.sh)
Chạy (Windows cũ): <GWT-Marketing-kit>/crawl-data/.venv/Scripts/python.exe scripts/xuat-khuyen-mai.py
"""
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent
# Token Google ai@gwt.vn (dạng authorized_user của google-auth, CHỈ đọc sheet). Thứ tự: biến BAP_GOOGLE_TOKEN → bản của
# GWT-Marketing-kit trên máy Windows cũ (nếu có) → ~/Bots/.secrets/google-token-bap.json trên Mac mini. Token PHẢI nằm
# ngoài thư mục bot: Bắp được đọc thư mục của chính nó (cwd), để token trong đó là để bot đọc được.
TOKEN_WINDOWS = Path(r"D:\01_WORKS\03_GWT\10. Claude-workspace\GWT-Marketing-kit") / "crawl-data" / "token.json"


def duong_token():
    if os.environ.get("BAP_GOOGLE_TOKEN"):
        return Path(os.environ["BAP_GOOGLE_TOKEN"])
    if TOKEN_WINDOWS.exists():
        return TOKEN_WINDOWS
    return Path.home() / "Bots" / ".secrets" / "google-token-bap.json"
SHEET = "1rd1vGHihMIM4QOiBLpU3YZb-ohxVbplAkion9TChmuI"
TAB = "Tracking CTKM"
RA = GOC / "du-lieu" / "khuyen-mai.md"
SO_THANG = 2  # ponytail: chỉ 2 tháng mới nhất (khối bên trái); tháng cũ hơn không phải "hiện tại"

COT_CHUNG = {"Giá niêm yết": "niem_yet", "Giá Shopee": "gia_shopee", "Kênh": "kenh",
             "Chương trình": "chuong_trinh", "Sản phẩm": "san_pham", "Loại CT": "loai"}
# Danh sách trắng cột trong khối tháng (so theo tiền tố tên, hàng 5)
COT_THANG = [("% Giảm", "giam"), ("Giá sau KM", "gia_sau"), ("Giá KH thấy", "gia_kh_thay"),
             ("Giá trị quà", "gia_tri_qua"), ("Mô tả quà tặng", "qua"), ("Tổng giá trị", "tong"), ("%Saving", "saving")]


def gon(s):
    return re.sub(r"\s*\n+\s*", " / ", (s or "").strip())


def doc_sheet():
    import gspread
    from google.oauth2.credentials import Credentials
    gc = gspread.authorize(Credentials.from_authorized_user_file(str(duong_token())))
    return gc.open_by_key(SHEET).worksheet(TAB).get_all_values()


def tach(v):
    h4, h5 = v[3], v[4]
    rong = max(len(r) for r in v)
    h4 = h4 + [""] * (rong - len(h4)); h5 = h5 + [""] * (rong - len(h5))
    chung = {COT_CHUNG[t.strip()]: j for j, t in enumerate(h4) if t.strip() in COT_CHUNG}
    thieu = set(COT_CHUNG.values()) - set(chung)
    if thieu:
        raise ValueError(f"hàng 4 thiếu cột {sorted(thieu)}")
    dau = [j for j, t in enumerate(h4) if re.match(r"^Tháng\s+\d+", t.strip())]
    if not dau:
        raise ValueError("không thấy khối 'Tháng N' ở hàng 4")
    khoi, bo = [], set()
    for k, j0 in enumerate(dau[:SO_THANG]):
        j1 = dau[k + 1] if k + 1 < len(dau) else rong
        cot = {}
        for j in range(j0, j1):
            ten = h5[j].strip()
            khop = [m for p, m in COT_THANG if ten.startswith(p)]
            if khop:
                cot[khop[0]] = j
            elif ten:
                bo.add(ten)
        khoi.append((h4[j0].strip(), cot))
    return chung, khoi, bo


def dung_md(v, chung, khoi):
    luc = datetime.now().strftime("%H:%M %d/%m/%Y")
    ra = [f"# Khuyến mại GWT (cập nhật {luc})", "",
          f"Nguồn: Google Sheet tab \"{TAB}\", tự xuất mỗi 2 giờ. Chỉ {SO_THANG} tháng mới nhất, chỉ cột khách thấy.",
          "Giá Shopee = niêm yết × 1,15 × (1 − % giảm). \"Giá KH thấy\" là giá một tài khoản cụ thể thấy SAU voucher riêng, không phải giá chung mọi khách.",
          "Giá khuyến mại FB GWT: chỉ gửi khách qua tin nhắn riêng, KHÔNG đăng công khai.", ""]
    for ten, cot in khoi:
        ra.append(f"## {ten}")
        kenh = ct = ""
        nhom = None
        for r in v[6:]:
            r = r + [""] * (max(len(x) for x in v) - len(r))
            if r[chung["kenh"]].strip():
                kenh = r[chung["kenh"]].strip()
            if r[chung["chuong_trinh"]].strip():
                ct = r[chung["chuong_trinh"]].strip()
            sp = r[chung["san_pham"]].strip()
            o = {m: gon(r[j]) for m, j in cot.items()}
            if not sp or not (o.get("giam") or o.get("gia_sau") or o.get("qua")):
                continue
            loai = r[chung["loai"]].strip()
            if (kenh, ct, loai) != nhom:
                nhom = (kenh, ct, loai)
                ra += ["", f"### {kenh} · {ct}" + (f" · {loai}" if loai else "")]
            # Giá gốc để so: Shopee tính trên giá Shopee (niêm yết × 1,15), kênh khác trên giá niêm yết.
            if kenh.lower().startswith("shopee"):
                goc = gon(r[chung["gia_shopee"]])
                goc = f"giá gốc Shopee {goc}" if goc else f"giá gốc Shopee = niêm yết {gon(r[chung['niem_yet']])} × 1,15"
            else:
                goc = f"niêm yết {gon(r[chung['niem_yet']])}" if gon(r[chung["niem_yet"]]) else ""
            dong = f"- **{sp}**: giảm {o.get('giam') or '?'} → {o.get('gia_sau') or '?'}" + (f" ({goc})" if goc else "")
            if o.get("gia_kh_thay"):
                dong += f"; giá KH thấy (voucher riêng): {o['gia_kh_thay']}"
            if o.get("qua"):
                # Cột "Mô tả quà tặng" đôi khi ghi khoản KHÁCH PHẢI TRẢ ("Thu phí lắp đặt 500.000đ"), không phải quà.
                nhan = "lưu ý (khách trả)" if re.match(r"(?i)^\s*thu phí", o["qua"]) else "quà"
                dong += f"; {nhan}: {o['qua']}" + (f" (trị giá {o['gia_tri_qua']})" if o.get("gia_tri_qua") else "")
            if o.get("tong"):
                dong += f"; tổng giá trị {o['tong']}"
            if o.get("saving"):
                dong += f"; %Saving {o['saving']}"
            ra.append(dong)
        ra.append("")
    return "\n".join(ra) + "\n"


def ghi_log(dong):
    (GOC / "logs").mkdir(exist_ok=True)
    with open(GOC / "logs" / "xuat-khuyen-mai.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps({"ts": datetime.now().isoformat(timespec="seconds"), **dong}, ensure_ascii=False) + "\n")


def main():
    try:
        v = doc_sheet()
        chung, khoi, bo = tach(v)
        md = dung_md(v, chung, khoi)
        RA.parent.mkdir(exist_ok=True)
        tam = RA.with_suffix(".tmp")
        tam.write_text(md, encoding="utf-8")
        os.replace(tam, RA)
        ghi_log({"ok": True, "thang": [t for t, _ in khoi], "cot_bo": sorted(bo), "dong": md.count("\n- ")})
        print(f"OK: {RA} | tháng {[t for t, _ in khoi]} | bỏ cột {sorted(bo)}")
    except Exception as e:  # giữ file cũ, bot vẫn đọc bản trước + thấy giờ cập nhật cũ
        ghi_log({"ok": False, "loi": f"{type(e).__name__}: {e}"})
        print(f"LỖI: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
