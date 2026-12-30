#!/usr/bin/env python3
"""Tóm tắt GitHub công khai của một ứng viên. Chỉ đọc, không clone, không chạy code.

Dùng: python3 -I xem_github.py <tài khoản hoặc link> [--repo N]
Cần `gh` đã đăng nhập.
"""
import argparse
import json
import re
import subprocess
import sys


def api(duong_dan):
    r = subprocess.run(["gh", "api", duong_dan], capture_output=True, text=True)
    if r.returncode:
        return None, (r.stderr.strip().splitlines() or ["lỗi không rõ"])[-1]
    return json.loads(r.stdout), None


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("tai_khoan")
    p.add_argument("--repo", type=int, default=8, help="số repo gốc mới nhất cần xem commit")
    a = p.parse_args()
    ten = re.sub(r"^(https?://)?(www\.)?github\.com/", "", a.tai_khoan).strip("/").split("/")[0]
    if not re.fullmatch(r"[A-Za-z0-9-]{1,39}", ten):
        sys.exit("Tên tài khoản không hợp lệ")

    nguoi, loi = api(f"users/{ten}")
    if loi:
        sys.exit(f"Không đọc được {ten}: {loi}")
    repos, trang = [], 1
    while True:
        lo, loi = api(f"users/{ten}/repos?per_page=100&sort=pushed&page={trang}")
        if loi:
            sys.exit(f"Không đọc được danh sách repo: {loi}")
        repos += lo
        if len(lo) < 100:
            break
        trang += 1

    goc = [r for r in repos if not r["fork"]]
    print(f"{ten} | tên: {nguoi.get('name') or '-'} | lập {nguoi['created_at'][:10]}")
    print(f"email: {nguoi.get('email') or '-'} | web: {nguoi.get('blog') or '-'} | công ty: {nguoi.get('company') or '-'} | nơi ở: {nguoi.get('location') or '-'}")
    print(f"{len(repos)} repo công khai: {len(goc)} gốc, {len(repos) - len(goc)} fork\n")
    for r in goc[: a.repo]:
        print(f"- {r['name']} | {r['language'] or '-'} | {r['size']} KB | {r['stargazers_count']} sao | đẩy {r['pushed_at'][:10]}")
        cs, loi = api(f"repos/{r['full_name']}/commits?per_page=100")
        if loi:
            print(f"  không đọc được commit ({loi})")
            continue
        cua = [c for c in cs if (c.get("author") or {}).get("login", "").lower() == ten.lower()]
        ngay = {c["commit"]["author"]["date"][:10] for c in cua}
        ai = sum("co-authored-by: claude" in c["commit"]["message"].lower() for c in cs)
        them = "+ (chỉ xem 100 mới nhất)" if len(cs) == 100 else ""
        print(f"  {len(cs)}{them} commit, gắn với tài khoản này {len(cua)}, trong {len(ngay)} ngày, Claude đồng tác giả {ai}")
    print("\nCommit có thể không gắn tài khoản nếu ứng viên dùng email khác. Số liệu chỉ để chọn repo cần đọc.")


if __name__ == "__main__":
    main()
