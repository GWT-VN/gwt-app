"""Xuất khuyến mại ra du-lieu/khuyen-mai.md cho bot Bắp đọc.

Giá máy + lõi Shopee: từ shopee/gia-plan.json (xuất từ artifact "Bảng giá Shopee – Facebook" bằng shopee/xuat-plan.mjs, đẩy
lên Mac mini bằng scripts/day-gia-len-mac.sh). Dũng chốt 2026-11-17: sheet "Tracking CTKM" thôi cập nhật, không đọc nữa.
Chỉ chép cột KHÁCH THẤY (giá gốc, % giảm, giá khách trả, quà, trạng thái); số thực nhận / affiliate KHÔNG vào file.
Lỗi → giữ file cũ, ghi logs/.
Cuối file thêm mục "Chương trình lõi Facebook" từ tab "Lõi POU" của sheet "GE - Filter Promotion" (Dũng chốt 2026-10-07).
Tab đó nằm ở FILE KHÁC: đọc hỏng thì mục lõi ghi "chưa đọc được", phần giá kế hoạch vẫn cập nhật.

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
PLAN = GOC / "shopee" / "gia-plan.json"
RA = GOC / "du-lieu" / "khuyen-mai.md"

# Chương trình lõi Facebook: Dũng chốt 2026-10-07 — tab "Lõi POU" (gid dưới đây) của sheet "GE - Filter Promotion" là
# chương trình lõi trên Facebook. Tab dạng báo giá: hàng tiêu đề có "TÊN LÕI LỌC"…"GIÁ BÁN"; dòng có tên mà không có số là
# tên máy (mở nhóm); bảng hết ở ô "Ghi chú:" (ô ngay dưới chép nguyên văn); đầu trang báo giá + giới thiệu công ty bỏ.
# Mở tab theo gid để đổi tên tab không gãy; cột tìm theo tiền tố tiêu đề như bảng CTKM.
SHEET_LOI = "1R7hV86EW4nUaAQb6Eerz4C_QNKXgEeY6_Ev9h7Tn8M0"
TAB_LOI_GID = 381671627
MUC_LOI = "Chương trình lõi Facebook"
COT_LOI = [("TÊN LÕI LỌC", "ten"), ("TUỔI THỌ", "tuoi_tho"), ("ĐVT", "dvt"), ("GIÁ NIÊM YẾT", "niem_yet"),
           ("KHUYẾN MÃI", "km"), ("GIÁ BÁN", "gia_ban")]

def gon(s):
    return re.sub(r"\s*\n+\s*", " / ", (s or "").strip())


def doc_plan():
    return json.loads(PLAN.read_text(encoding="utf-8"))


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


def tien(n):
    return f"{n:,.0f}".replace(",", ".") + " đ"


TRANG_THAI = {"ok": "đã cài trên Shopee", "change": "đang đổi", "pending": "chưa cài", "hold": "giữ mức đang cài"}


def trang_thai(r):
    nhan, ghi = TRANG_THAI[r["trang_thai"]], r.get("ghi_chu")
    return f"trạng thái: {nhan}" + (f" ({ghi})" if ghi and ghi != nhan else "")


# Tra cứu NỘI BỘ: file CHỈ mang số có trong plan, KHÔNG tự tính, KHÔNG thêm câu dặn dò (Dũng chốt 2026-10-05, giữ nguyên khi
# đổi nguồn sang artifact 2026-11-17). Số thực nhận / affiliate nằm trong gia-plan.json cho bản tin nhưng KHÔNG chép sang đây.
def dung_md_plan(p):
    luc = datetime.now().strftime("%H:%M %d/%m/%Y")
    ngay = "/".join(reversed(p["cap_nhat"].split("-")))
    ra = [f"# Khuyến mại GWT (cập nhật {luc})", "",
          f"Nguồn: {p['nguon']}, bảng giá kế hoạch cập nhật {ngay}. Dịp: Ngày đôi = ngày trùng số tháng (vd 11/11);"
          " 15/25 = ngày 15 và 25; còn lại Ngày thường. \"Khách trả\" là số trong bảng giá kế hoạch (đã trừ voucher Shopee).",
          "", "## Máy lọc nước"]
    for ma in dict.fromkeys(r["ma"] for r in p["may"]):
        dong = [r for r in p["may"] if r["ma"] == ma]
        ra += ["", f"### {ma}"]
        for r in dong:
            ra.append(f"- **{r['dip']}**: Shopee GWT: giá gốc {tien(r['goc_shopee'])} · giảm {r['giam']}% · khách trả"
                      f" {tien(r['khach'])} · Shopee Hannah Olala ({r['hannah_ct']}): giảm {r['hannah_giam']}% · khách trả"
                      f" {tien(r['hannah_khach'])} · {trang_thai(r)}")
        # ponytail: artifact để giá FB giống nhau mọi dịp → in 1 dòng; nếu khác thì in từng mức, không gộp
        for goc, giam, gia in sorted({(r["fb_goc"], r["fb_giam"], r["fb_gia"]) for r in dong}):
            ra.append(f"- Facebook: giá gốc {tien(goc)} · giảm {giam}% · giá bán {tien(gia)}")
        for qua in dict.fromkeys(r["qua"] for r in dong if r["qua"]):
            ra.append("- Quà tặng: " + gon(qua))
    ra += ["", "## Lõi lọc trên Shopee"]
    for may in dict.fromkeys(r["may"] for r in p["loi"]):
        ra += ["", f"### {may}"]
        for r in (x for x in p["loi"] if x["may"] == may):
            ra.append(f"- **{r['loi']}**: giá gốc {tien(r['goc_shopee'])} · giảm {r['giam']}% · giá sau KM {tien(r['sau_km'])}"
                      f" · khách trả {tien(r['khach'])} · giá FB {tien(r['fb_gia'])} · {trang_thai(r)}")
    return "\n".join(ra) + "\n"


def ghi_log(dong):
    (GOC / "logs").mkdir(exist_ok=True)
    with open(GOC / "logs" / "xuat-khuyen-mai.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps({"ts": datetime.now().isoformat(timespec="seconds"), **dong}, ensure_ascii=False) + "\n")


def main():
    try:
        p = doc_plan()
        loi_md, loi_tab = phan_loi()
        md = dung_md_plan(p) + "\n" + loi_md
        RA.parent.mkdir(exist_ok=True)
        tam = RA.with_suffix(".tmp")
        tam.write_text(md, encoding="utf-8")
        os.replace(tam, RA)
        ghi_log({"ok": True, "plan": p["cap_nhat"], "dong": md.count("\n- "), "tab_loi": loi_tab or "ok"})
        print(f"OK: {RA} | plan {p['cap_nhat']} | tab lõi: {loi_tab or 'ok'}")
    except Exception as e:  # giữ file cũ, bot vẫn đọc bản trước + thấy giờ cập nhật cũ
        ghi_log({"ok": False, "loi": f"{type(e).__name__}: {e}"})
        print(f"LỖI: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
