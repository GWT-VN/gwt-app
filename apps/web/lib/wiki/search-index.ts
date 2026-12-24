import "server-only";
import { buildSearchIndex as buildMarketing } from "../marketing/search-index";
import type { SearchItem } from "@/components/marketing/Search";
import { slugTieuDe } from "@/components/marketing/Markdown";
import { SAN_PHAM } from "./data/san-pham";
import { tabCuaMay, type SanPham } from "./kieu";
import { PHONG_WIKI } from "./nav";

/**
 * Chỉ mục tìm kiếm chung của Wiki, xếp theo thứ người đọc hay cần trước (ô tìm chỉ hiện 8 dòng đầu): bài và trang →
 * tab, câu hỏi, mã lỗi của máy → luật, ca mẫu → mã dữ kiện `F-xxx`.
 *
 * ⚠️ Chỉ mục này đi vào bundle client. Chỉ nhét TIÊU ĐỀ và mã, **không nhét giá trị dữ kiện** —
 * mục K (doanh thu, tồn kho, chiết khấu) và các dòng 🔴 không được rò ra ngoài chỉ mục.
 */
export function buildSearchIndex(): SearchItem[] {
  const trang: SearchItem[] = PHONG_WIKI.flatMap((p) => [
    { href: p.href, title: p.ten, kind: p.moTa },
    ...p.khoi.flatMap((k) => k.trang.map((t) => ({ href: t.href, title: t.ten, kind: `${p.ten} · ${t.moTa}` }))),
  ]);
  const may = SAN_PHAM.flatMap((sp) => [
    ...tabCuaMay(sp).flatMap((t) => t.trang.map((x) => ({
      href: x.href, title: x.ten, kind: x.ten === t.ten ? sp.ten : `${sp.ten} · ${t.ten}`,
    }))),
    ...cauHoi(sp),
    ...maLoi(sp),
  ]);
  const duKien = SAN_PHAM.flatMap((sp) => sp.facts.map((f) => ({
    href: `/wiki/san-pham/${sp.ma}/tra-cuu#${f.ma}`,
    title: `${f.ma} — ${boDauMd(f.duKien)}`,
    kind: `Số liệu · ${f.tenNhom}`,
  })));
  return [...trang, ...may, ...buildMarketing(), ...duKien];
}

/** Q1…Q40 của bộ hỏi–đáp: gõ một chữ trong câu hỏi là nhảy thẳng tới câu đó. */
export function cauHoi(sp: SanPham): SearchItem[] {
  const md = sp.phan.find((p) => p.slug === "hoi-dap")?.noiDung ?? "";
  return [...md.matchAll(/^###\s+(Q\d+\..+?)\s*$/gm)].map(([, q]) => ({
    href: `/wiki/san-pham/${sp.ma}/phan/hoi-dap#${slugTieuDe(q)}`, title: boDauMd(q), kind: `Hỏi đáp · ${sp.ten}`,
  }));
}

/** Mã hiện trên vòi (`E4`, `C1`…) lấy từ các bảng mã đầu phần Lỗi. */
export function maLoi(sp: SanPham): SearchItem[] {
  const md = sp.phan.find((p) => p.slug === "loi-xu-ly")?.noiDung ?? "";
  const dau = md.match(/^##\s+(1\..+?)\s*$/m)?.[1];
  return [...md.matchAll(/^\|\s*`([A-Z][A-Z0-9])`\s*\|\s*([^|]+?)\s*\|/gm)].map(([, ma, nghia]) => ({
    href: `/wiki/san-pham/${sp.ma}/phan/loi-xu-ly${dau ? `#${slugTieuDe(dau)}` : ""}`,
    title: `Mã ${ma} — ${boDauMd(nghia)}`, kind: `Lỗi & xử lý · ${sp.ten}`,
  }));
}

/** Bỏ cú pháp markdown thô để tiêu đề trong ô tìm kiếm không lộ ra `**`, `` ` ``. */
function boDauMd(s: string): string {
  return s.replace(/[*`_]/g, "").replace(/\s+/g, " ").trim();
}
