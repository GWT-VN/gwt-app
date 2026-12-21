"""Cập nhật bản sao CHỈ ĐỌC của GWT-ERP cho bot Bắp (kho tri thức chatbot + Wiki) theo origin/main.

Bản sao: ../gwt-discord-bot-erp (clone riêng, sparse 3 thư mục, depth 1). KHÔNG đụng repo GWT-ERP dùng chung
(nhiều phiên khác đang làm ở đó). Bản sao chỉ để đọc nên reset --hard là an toàn. Chạy ngầm bằng pythonw (task Windows).
Lỗi mạng/auth → giữ bản cũ, ghi logs/cap-nhat-erp.jsonl.
"""
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent
BAN_SAO = GOC.parent / "gwt-discord-bot-erp"
THU_MUC = ["docs/chatbot-knowledge", "docs/chatbot-product-docs", "lib/wiki/noi-dung"]
AN = 0x08000000 if sys.platform == "win32" else 0  # CREATE_NO_WINDOW: không bật cửa sổ console


def git(*a):
    r = subprocess.run(["git", "-C", str(BAN_SAO), *a], capture_output=True, text=True, encoding="utf-8",
                       creationflags=AN, timeout=120)
    if r.returncode:
        raise RuntimeError(f"git {' '.join(a)}: {r.stderr.strip()[:300]}")
    return r.stdout.strip()


def ghi_log(dong):
    (GOC / "logs").mkdir(exist_ok=True)
    with open(GOC / "logs" / "cap-nhat-erp.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps({"ts": datetime.now().isoformat(timespec="seconds"), **dong}, ensure_ascii=False) + "\n")


def main():
    try:
        cu = git("rev-parse", "HEAD")
        git("fetch", "--depth", "1", "origin", "main")
        moi = git("rev-parse", "FETCH_HEAD")
        doi = []
        if moi != cu:
            git("reset", "--hard", "FETCH_HEAD")
            try:
                doi = git("diff", "--name-only", cu, moi, "--", *THU_MUC).splitlines()
            except RuntimeError:  # depth 1: commit cũ có thể không còn để so
                doi = ["(không so được, đã lấy bản mới)"]
        ghi_log({"ok": True, "tu": cu[:7], "den": moi[:7], "file_doi": doi[:50], "so_file_doi": len(doi)})
        print(f"OK {cu[:7]} -> {moi[:7]}, {len(doi)} file đổi")
    except Exception as e:
        ghi_log({"ok": False, "loi": f"{type(e).__name__}: {e}"})
        print(f"LỖI: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
