"""Xuất khuyến mại từ Google Sheet "Tracking CTKM" ra du-lieu/khuyen-mai.md cho bot Bắp đọc.

Bot KHÔNG cầm quyền Google: script này chạy theo lịch (launchd trên Mac mini), đọc sheet CHỈ ĐỌC bằng token ai@gwt.vn, chỉ giữ cột KHÁCH THẤY theo DANH SÁCH TRẮNG (cột lạ/mới, phí sàn, thực nhận, hoa hồng đều bị bỏ).
Tìm khối tháng theo tiêu đề hàng 4 và cột theo tên hàng 5 (người dùng hay sắp lại cột). Lỗi → giữ file cũ, ghi logs/.
Cuối file thêm mục "Chương trình lõi Facebook" từ tab "Lõi POU" của sheet "GE - Filter Promotion" (Dũng chốt 2026-10-07).
Tab đó nằm ở FILE KHÁC: đọc hỏng thì mục lõi ghi "chưa đọc được", bảng CTKM vẫn cập nhật.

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

# Chương trình lõi Facebook: Dũng chốt 2026-10-07 — tab "Lõi POU" (gid dưới đây) của sheet "GE - Filter Promotion" là
# chương trình lõi trên Facebook. Tab dạng báo giá: hàng tiêu đề có "TÊN LÕI LỌC"…"GIÁ BÁN"; dòng có tên mà không có số là
# tên máy (mở nhóm); bảng hết ở ô "Ghi chú:" (ô ngay dưới chép nguyên văn); đầu trang báo giá + giới thiệu công ty bỏ.
# Mở tab theo gid để đổi tên tab không gãy; cột tìm theo tiền tố tiêu đề như bảng CTKM.
SHEET_LOI = "1R7hV86EW4nUaAQb6Eerz4C_QNKXgEeY6_Ev9h7Tn8M0"
TAB_LOI_GID = 381671627
MUC_LOI = "Chương trình lõi Facebook"
COT_LOI = [("TÊN LÕI LỌC", "ten"), ("TUỔI THỌ", "tuoi_tho"), ("ĐVT", "dvt"), ("GIÁ NIÊM YẾT", "niem_yet"),
           ("KHUYẾN MÃI", "km"), ("GIÁ BÁN", "gia_ban")]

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
    gc.set_timeout(60)  # 09/11/2026: mạng chập chờn làm 1 lượt treo 2 ngày (chặn launchd chạy lại) — quá 60 s thì lỗi, lượt sau thử lại
    return gc.open_by_key(SHEET).worksheet(TAB).get_all_values()


def doc_loi():
    import gspread
    from google.oauth2.credentials import Credentials
    gc = gspread.authorize(Credentials.from_authorized_user_file(str(duong_token())))
    gc.set_timeout(60)  # 09/11/2026: mạng chập chờn làm 1 lượt treo 2 ngày (chặn launchd chạy lại) — quá 60 s thì lỗi, lượt sau thử lại
    sh = gc.open_by_key(SHEET_LOI)
    ws = sh.get_worksheet_by_id(TAB_LOI_GID)
    return sh.title, ws.title, ws.get_all_values()


def dung_md_loi(v, ten_file, ten_tab):
    hang = next((i for i, r in enumerate(v[:30]) if any(c.strip().startswith("TÊN LÕI LỌC") for c in r)), None)
    if hang is None:
        raise ValueError("tab lõi: không thấy hàng tiêu đề 'TÊN LÕI LỌC'")
    h = v[hang]
    cot = {}
    for j, t in enumerate(h):
        khop = [m for p, m in COT_LOI if t.strip().startswith(p)]
        if khop and khop[0] not in cot:
            cot[khop[0]] = j
    if not {"ten", "gia_ban"} <= set(cot):
        raise ValueError(f"tab lõi: hàng tiêu đề thiếu cột {sorted({'ten', 'gia_ban'} - set(cot))}")
    so = [m for _, m in COT_LOI if m != "ten" and m in cot]
    ra = [f'## {MUC_LOI} (sheet "{ten_file}", tab "{ten_tab}")', "",
          "Dũng chốt 2026-10-07: tab này là chương trình lõi trên Facebook. Mỗi dòng ghi đúng tên cột và giá trị ô trong"
          " sheet; ô trống thì không ghi.", ""]
    dong_gia = 0
    for i in range(hang + 1, len(v)):
        r = v[i]
        o = {m: gon(r[j]) if j < len(r) else "" for m, j in cot.items()}
        dau = next((gon(c) for c in r if c.strip()), "")
        if dau.startswith("Ghi chú"):
            ghi = [dau]
            for rr in v[i + 1:]:
                if not any(c.strip() for c in rr):
                    break
                ghi += [gon(c) for c in rr if c.strip()]
            ra += ["", " ".join(ghi)]
            break
        gia = [m for m in so if o[m]]
        if gia and o["ten"]:
            ra.append(f"- **{o['ten']}**: " + " · ".join(f"{h[cot[m]].strip()}: {o[m]}" for m in gia))
            dong_gia += 1
        elif dau and not gia:
            ra += ([""] if ra[-1] else []) + [f"### {dau}"]
    if not dong_gia:
        raise ValueError("tab lõi: không có dòng giá nào dưới hàng tiêu đề")
    return "\n".join(ra) + "\n"


def phan_loi():
    """Mục lõi Facebook + lỗi (None nếu ổn). Hỏng thì chỉ mục này báo chưa đọc được — KHÔNG chặn bảng CTKM."""
    try:
        ten_file, ten_tab, v = doc_loi()
        return dung_md_loi(v, ten_file, ten_tab), None
    except Exception as e:
        luc = datetime.now().strftime("%H:%M %d/%m/%Y")
        return f"## {MUC_LOI}\n\nChưa đọc được tab lõi lúc {luc}; bản này không có bảng lõi.\n", f"{type(e).__name__}: {e}"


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


# Tra cứu NỘI BỘ: file CHỈ mang chữ/số có trong sheet (Dũng chốt 2026-10-05). Nhãn = đúng tên cột ở hàng 4/5, giá trị =
# nguyên văn ô; ô trống thì bỏ, KHÔNG tự tính, KHÔNG tự đổi nhãn, KHÔNG thêm câu dặn dò. Bản trước tự thêm một câu dặn
# về cách gửi giá FB cho khách (sheet không có) → Bắp nói như luật thật.
THU_TU = ["giam", "gia_sau", "gia_kh_thay", "qua", "gia_tri_qua", "tong", "saving"]


def dung_md(v, chung, khoi):
    luc = datetime.now().strftime("%H:%M %d/%m/%Y")
    h4, h5 = v[3], v[4]
    rong = max(len(x) for x in v)
    ra = [f"# Khuyến mại GWT (cập nhật {luc})", "",
          f"Nguồn: Google Sheet tab \"{TAB}\", tự xuất mỗi 2 giờ. Chỉ {SO_THANG} tháng mới nhất. Mỗi dòng ghi đúng tên cột và"
          " giá trị ô trong sheet; ô trống thì không ghi.", ""]
    for ten, cot in khoi:
        ra.append(f"## {ten}")
        kenh = ct = ""
        nhom = None
        for r in v[6:]:
            r = r + [""] * (rong - len(r))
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
            phan = [f"{h5[cot[m]].strip()}: {o[m]}" for m in THU_TU[:3] if o.get(m)]
            phan += [f"{h4[chung[m]].strip()}: {gon(r[chung[m]])}" for m in ("niem_yet", "gia_shopee") if gon(r[chung[m]])]
            phan += [f"{h5[cot[m]].strip()}: {o[m]}" for m in THU_TU[3:] if o.get(m)]
            ra.append(f"- **{sp}**: " + " · ".join(phan))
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
        loi_md, loi_tab = phan_loi()
        md = dung_md(v, chung, khoi) + "\n" + loi_md
        RA.parent.mkdir(exist_ok=True)
        tam = RA.with_suffix(".tmp")
        tam.write_text(md, encoding="utf-8")
        os.replace(tam, RA)
        ghi_log({"ok": True, "thang": [t for t, _ in khoi], "cot_bo": sorted(bo), "dong": md.count("\n- "),
                 "tab_loi": loi_tab or "ok"})
        print(f"OK: {RA} | tháng {[t for t, _ in khoi]} | bỏ cột {sorted(bo)} | tab lõi: {loi_tab or 'ok'}")
    except Exception as e:  # giữ file cũ, bot vẫn đọc bản trước + thấy giờ cập nhật cũ
        ghi_log({"ok": False, "loi": f"{type(e).__name__}: {e}"})
        print(f"LỖI: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
