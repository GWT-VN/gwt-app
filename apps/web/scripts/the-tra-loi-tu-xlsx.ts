/**
 * Sinh `lib/chatbot/pancake/the-noi-dung.ts` (nội dung thẻ "Hỗ trợ trả lời" Pancake bot được gửi) từ tệp xuất Pancake
 * (Cài đặt → Hỗ trợ trả lời → xuất .xlsx: sheet `quick_replies`, cột shortcut / message / photos / folders / files).
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/the-tra-loi-tu-xlsx.ts "<tệp>.xlsx"
 * Chỉ lấy thẻ có trong the-tra-loi.ts; ảnh chỉ giữ link CDN Pancake (https, *.pancake.vn). Mỗi dòng tệp = một TIN của thẻ.
 * Tin bot không gửi được mang `chiNv`: có số tài khoản, ảnh ngoài kho Pancake, có tệp / thư mục đính kèm.
 * In ra thẻ trong danh sách mà tệp không có (đổi tên / xoá trên Pancake → sửa the-tra-loi.ts) và số thẻ ngoài danh sách.
 * Chép từ GWT-ERP scripts/chatbot/the-tra-loi-tu-xlsx.mjs @4996009, đổi exceljs → xlsx (gói sẵn có của apps/web).
 */
import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import XLSX from "xlsx";

import { coSoTaiKhoan, THE_TRA_LOI } from "../lib/chatbot/pancake/the-tra-loi.ts";

const RA = new URL("../lib/chatbot/pancake/the-noi-dung.ts", import.meta.url);
const ANH = /^https:\/\/([a-z0-9-]+\.)*pancake\.vn\//i; // cùng luật tai-anh.ts

const tep = process.argv[2];
if (!tep) { console.error("Cần đường dẫn tệp .xlsx xuất từ Pancake"); process.exit(1); }
const ws = XLSX.readFile(tep).Sheets.quick_replies;
if (!ws) { console.error("Tệp không có sheet quick_replies"); process.exit(1); }
const hang = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
for (const k of ["shortcut", "message", "photos"]) if (!hang.length || !(k in hang[0])) { console.error(`Thiếu cột ${k}`); process.exit(1); }

const canLay = new Set(THE_TRA_LOI.map((t) => t.ten));
const noiDung: Record<string, { chu: string; anh: string[]; chiNv?: string }[]> = {};
const ngoai = new Set<string>();
const daGan: string[] = [];
const chu = (v: unknown) => String(v ?? "").trim();
for (const r of hang) {
  const ten = chu(r.shortcut).normalize("NFC");
  if (!ten) continue;
  if (!canLay.has(ten)) { ngoai.add(ten); continue; }
  const link = chu(r.photos).split(/[\s,]+/).map((s) => s.replace(/^\[?"?|"?\]?$/g, "")).filter((s) => /^https?:\/\//.test(s));
  const anh = link.filter((u) => ANH.test(u));
  const noi = chu(r.message);
  const coTep = ["files", "folders"].some((k) => !["", "[]"].includes(chu(r[k])));
  const chiNv = coSoTaiKhoan(noi) ? "có số tài khoản ngân hàng"
    : anh.length < link.length ? "có ảnh ngoài kho Pancake — bot không gửi được"
      : coTep ? "có tệp đính kèm — bot không gửi được" : null;
  (noiDung[ten] ??= []).push({ chu: noi, anh, ...(chiNv ? { chiNv } : {}) });
  if (chiNv) daGan.push(`${ten}#${noiDung[ten].length}: ${chiNv}`);
}

const giay = /_(\d{10})\.xlsx$/i.exec(basename(tep))?.[1];
const ngay = new Date((giay ? Number(giay) * 1000 : Date.now()) + 7 * 3_600_000).toISOString().slice(0, 10);
writeFileSync(RA, `/**
 * TỆP SINH — đừng sửa tay. Nội dung thẻ "Hỗ trợ trả lời" Pancake (chỉ thẻ có trong the-tra-loi.ts) bot được gửi.
 * Cập nhật: xuất lại từ Pancake rồi chạy scripts/the-tra-loi-tu-xlsx.ts "<tệp>.xlsx".
 */
export const NGAY_XUAT_THE = ${JSON.stringify(ngay)};
export const NOI_DUNG_THE: Readonly<Record<string, readonly { chu: string; anh: readonly string[]; chiNv?: string }[]>> = ${
  // mã ảnh CDN là dãy hex dài, máy quét PII hay bắt nhầm thành SĐT (2026-12-03, ảnh thẻ CTS20lõi) → đánh dấu từng dòng link ảnh.
  JSON.stringify(noiDung, null, 2).replace(/^(\s+"https:\/\/[^"\s]+",?)$/gm, "$1 // pii-ok: mã ảnh CDN")};
`);
console.log(JSON.stringify({ viec: "xong", ngay, the: Object.keys(noiDung).length, thieu: [...canLay].filter((t) => !noiDung[t]), ngoaiDanhSach: ngoai.size, chiNv: daGan }));
