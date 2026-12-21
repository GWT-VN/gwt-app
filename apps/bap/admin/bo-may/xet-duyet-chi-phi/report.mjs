#!/usr/bin/env node
// Báo cáo sổ quỹ hằng ngày → một thẻ mỗi sổ, đăng vào KÊNH sổ đó (từ 2026-11-17; trước đó DM REPORT_RECIPIENTS).
// THUẦN NODE (lượt 20:30: scanner.mjs gọi file này).
// Đọc THẲNG 2 file Sheet / 4 tab (channels.json _books — Trang "Sổ quỹ" + "Sổ tạm ứng"; Hiền "Sổ tiền mặt" + "Sổ tạm ứng"):
// Tồn quỹ mỗi quỹ · thu/chi hôm nay · CÓ-HĐ chưa hoàn ứng.
// KHÔNG PHÁT SINH THÌ KHÔNG GỬI (Dũng 2026-10-19, spec docs/superpowers/specs/2026-10-19-admin-khong-phat-sinh-design.md):
// ngày báo cáo không có dòng thu/chi nào ở mọi quỹ → im. Chủ nhật mà cả tuần T2–CN trống → MỘT tin tổng kết tuần.
// Hàm thuần (tomTatQuy, khoangKy, buildMessage, baoCaoKy…) dùng chung với lệnh MCP bao_cao_quy (admin/so-quy/mot-tin.mjs).
//   node xet-duyet-chi-phi/report.mjs [--dry] [--date=dd/mm/yyyy]
// Cần env: DISCORD_BOT_TOKEN (REPORT_RECIPIENTS giờ chỉ là danh sách được hỏi bao_cao_quy) — CLI tự nạp
// ~/Bots/.secrets/admin.env + token discord-admin (chạy tay được).

import { readFileSync, appendFileSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { google } from "googleapis";
import { getAuthClient } from "../lib/google-auth.mjs";
import { reportDayDMY, toISO } from "./books.mjs";
import { napBiMat } from "../../chung/bi-mat.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, "..");
// Chạy CLI hay bị import làm thư viện (MCP): thư viện thì KHÔNG chdir, KHÔNG thoát process — die() ném lỗi.
const LA_CLI = path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url);
function loadEnv() {
  try {
    for (const line of readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/i);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
    }
  } catch {}
}
loadEnv();

const TOKEN = () => process.env.DISCORD_BOT_TOKEN;
const CHANS = JSON.parse(readFileSync(path.join(DIR, "channels.json"), "utf8"));
const BOOKS = CHANS._books || {};
const API = "https://discord.com/api/v10";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const dateArg = (args.find((a) => a.startsWith("--date=")) || "").split("=")[1];

function logLine(s) {
  try { mkdirSync(path.join(ROOT, "xet-duyet-chi-phi", "logs"), { recursive: true }); } catch {}
  try { appendFileSync(path.join(ROOT, "xet-duyet-chi-phi", "logs", "report.log"), `[${new Date().toISOString()}] ${s}\n`); } catch {}
  console.log(s);
}
function die(m) { logLine("LỖI: " + m); if (LA_CLI) process.exit(1); throw new Error(m); }

const pad = (n) => String(n).padStart(2, "0");
const vnd = (n) => (Number(n) || 0).toLocaleString("vi-VN");
const num = (v) => Number(String(v ?? "").replace(/[^\d.-]/g, "")) || 0;
// dd/mm/yyyy từ ô ngày — chấp nhận cả CHUỖI lẫn SỐ SERIAL (Sheets tự đổi ngày → serial).
export const dmy = (v) => {
  if (typeof v === "number" && v > 0) { const d = new Date(Math.round((v - 25569) * 86400000)); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; }
  const m = String(v ?? "").match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); return m ? `${pad(m[1])}/${pad(m[2])}/${m[3]}` : "";
};
// Ngày lịch dd/mm/yyyy ↔ Date 00:00 UTC (cộng/trừ ngày, lấy thứ — không lệ thuộc TZ máy). Ngày không có thật (31/02) → null.
const sangNgay = (s) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || ""), d = m && new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return d && d.getUTCDate() === +m[1] && d.getUTCMonth() === +m[2] - 1 ? d : null;
};
const raChu = (d) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const cong = (d, n) => new Date(d.getTime() + n * 86400e3);
const soNgay = (s) => Number(s.slice(6) + s.slice(3, 5) + s.slice(0, 2)) || 0; // dd/mm/yyyy → yyyymmdd để so; rỗng → 0
const khoangChu = (a, b) => (a === b ? a : `${a.slice(6) === b.slice(6) ? a.slice(0, 5) : a}–${b}`);
// Ngày lịch VN của thời điểm t (ms) — VN không có giờ mùa hè, +7 cố định.
export const ngayVN = (t) => raChu(new Date(t + 7 * 3600e3));
// Tuần thứ Hai–Chủ nhật chứa ngày s (dd/mm/yyyy).
export function tuanCua(s) {
  const d = sangNgay(s), t2 = cong(d, -((d.getUTCDay() + 6) % 7));
  return { tu: raChu(t2), den: raChu(cong(t2, 6)) };
}

// Kỳ của lệnh hỏi bao_cao_quy → { tu, den, nhan }, theo lịch VN lúc hỏi (`now` ms; KHÔNG lùi 6 giờ như báo cáo cuối ngày).
// hien_tai: tu/den rỗng = chỉ tồn quỹ. khoang: tu/den dd/mm/yyyy, ≤ 366 ngày. Sai → ném.
export const KY = ["hien_tai", "hom_nay", "hom_qua", "tuan_nay", "thang_nay", "khoang"];
export function khoangKy(ky, now, { tu, den } = {}) {
  const h = ngayVN(now);
  const ve = (a, b, ten) => ({ tu: a, den: b, nhan: [ten, khoangChu(a, b)].filter(Boolean).join(" ") });
  switch (ky) {
    case "hien_tai": return { tu: "", den: "", nhan: "đến hiện tại" };
    case "hom_nay": return ve(h, h, "hôm nay");
    case "hom_qua": { const q = raChu(cong(sangNgay(h), -1)); return ve(q, q, "hôm qua"); }
    case "tuan_nay": return ve(tuanCua(h).tu, h, "tuần này");
    case "thang_nay": return ve(`01/${h.slice(3)}`, h, "tháng này");
    case "khoang": {
      const a = dmy(tu), b = dmy(den || tu), da = sangNgay(a), db = sangNgay(b);
      if (!da || !db) throw new Error("khoảng ngày cần tu/den dạng dd/mm/yyyy có thật");
      if (da > db) throw new Error("khoảng ngày: tu phải trước hoặc bằng den");
      if ((db - da) / 86400e3 >= 366) throw new Error("khoảng ngày tối đa 366 ngày");
      return ve(a, b, "");
    }
    default: throw new Error(`kỳ không hợp lệ: ${String(ky).slice(0, 20)} (có: ${KY.join(", ")})`);
  }
}

// 4 quỹ = 4 (file, tab). Sổ Hiền và sổ Trang mỗi sổ 2 tab trong CÙNG 1 file.
// hoanMoiChi: "Quỹ chị Trang" (tiền chị tự ứng) — chưa hoàn = MỌI dòng chi chưa "Đã hoàn" (không chỉ HĐ "Có").
// Thiếu tabs.tienmat của Trang (lùi config) → một nguồn Trang như cũ.
export const SOURCES = [
  { key: "trang", label: "Quỹ chị Trang", book: "trang", tab: BOOKS.trang?.tabs.default, hoanMoiChi: !!BOOKS.trang?.tabs.tienmat },
  ...(BOOKS.trang?.tabs.tienmat ? [{ key: "trang_tienmat", label: "Tiền mặt — chị Trang", book: "trang", tab: BOOKS.trang.tabs.tienmat }] : []),
  { key: "hien_tienmat", label: "Tiền mặt — chị Hiền", book: "hien", tab: BOOKS.hien?.tabs.tienmat },
  { key: "hien_tamung", label: "Tạm ứng — chị Hiền", book: "hien", tab: BOOKS.hien?.tabs.tamung },
];

// Đọc lại 1 lần sau ~2s: một lỗi tạm (429/5xx) ở MỘT tab là hỏng CẢ báo cáo. Hỏng lần hai thì ném — KHÔNG đổi thành
// sổ rỗng: tồn 0 / "không phát sinh" giả là số sai im lặng.
export async function docLai(fn, { ngu = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  try { return await fn(); } catch { await ngu(2000); return fn(); }
}

export async function readBooks() {
  const sheets = google.sheets({ version: "v4", auth: getAuthClient() });
  const out = {};
  for (const s of SOURCES) {
    const r = await docLai(() => sheets.spreadsheets.values.get({
      spreadsheetId: BOOKS[s.book].sheetId, range: `${s.tab}!A2:M`, valueRenderOption: "UNFORMATTED_VALUE",
    }));
    out[s.key] = r.data.values || [];
  }
  return out;
}

// Một quỹ: tồn (MỌI dòng = tồn hiện tại) · thu/chi + số khoản mang ngày trong [tu, den] · CÓ HĐ chưa hoàn ứng. tu rỗng = không tính kỳ.
// Sổ quỹ: Ngày idx1 · Hóa đơn idx4 · Thu idx5 · Chi idx6 · Đã hoàn ứng idx8.
export function tomTatQuy(rows, tu = "", den = tu, hoanMoiChi = false) {
  const a = soNgay(tu), b = soNgay(den);
  let thuAll = 0, chiAll = 0, thu = 0, chi = 0, soKhoan = 0, coUnpaid = 0, coUnpaidCount = 0;
  for (const row of rows) {
    const t = num(row[5]), c = num(row[6]);
    if (!t && !c) continue;
    thuAll += t; chiAll += c;
    const k = soNgay(dmy(row[1]));
    if (a && k >= a && k <= b) { thu += t; chi += c; soKhoan++; }
    if ((hoanMoiChi ? c > 0 : String(row[4] ?? "").trim() === "Có") && String(row[8] ?? "").trim() !== "Đã hoàn") { coUnpaid += c; coUnpaidCount++; }
  }
  return { ton: thuAll - chiAll, thu, chi, soKhoan, coUnpaid, coUnpaidCount };
}
export const tomTat = (t, tu, den) => Object.fromEntries(SOURCES.map((src) => [src.key, tomTatQuy(t[src.key] || [], tu, den, src.hoanMoiChi)]));
// "Phát sinh" = ít nhất một dòng thu/chi mang ngày trong kỳ, ở BẤT KỲ quỹ nào.
export const coPhatSinh = (s) => SOURCES.some((src) => s[src.key].soKhoan > 0);

// ky: nhãn dòng thu/chi (null = bỏ dòng); ton: nhãn dòng tồn quỹ.
function fundBlock(label, s, ky, ton, hoanMoiChi) {
  return [
    `💵 **${label}**`,
    ...(ky ? [`• ${ky} — Thu: **${vnd(s.thu)}đ** · Chi: **${vnd(s.chi)}đ**`] : []),
    `• ${ton}: **${vnd(s.ton)}đ**`,
    `• ${hoanMoiChi ? "Chưa hoàn ứng" : "CÓ HĐ chưa hoàn ứng"}: ${vnd(s.coUnpaid)}đ (${s.coUnpaidCount} khoản)`,
    ``,
  ];
}

// Mặc định = báo cáo ngày (định dạng giữ nguyên từ trước 2026-10-19).
export function buildMessage(s, { tieuDe, ky = "Hôm nay", ton = "Tồn quỹ" }) {
  const L = [`📋 **SỔ QUỸ TIỀN MẶT GWT — ${tieuDe}**`, ``];
  for (const src of SOURCES) L.push(...fundBlock(src.label, s[src.key], ky, ton, src.hoanMoiChi));
  L.push(`⏰ Nhắc **tick cột "Đã hoàn ứng"** khi công ty hoàn tiền cho quỹ.`, ``);
  L.push(`📊 Sổ Trang: https://docs.google.com/spreadsheets/d/${BOOKS.trang.sheetId}`);
  L.push(`📊 Sổ Hiền (2 tab): https://docs.google.com/spreadsheets/d/${BOOKS.hien.sheetId}`);
  return L.join("\n");
}
// Trả lời lệnh hỏi theo kỳ (k = khoangKy): tồn quỹ ghi rõ là HIỆN TẠI, không phải cuối kỳ.
export const baoCaoKy = (t, k) => buildMessage(tomTat(t, k.tu, k.den), { tieuDe: k.nhan, ky: k.tu ? "Trong kỳ" : null, ton: "Tồn quỹ hiện tại" });
// ── Báo cáo cuối ngày: MỘT THẺ (embed) mỗi sổ, đăng vào kênh sổ đó (Dũng 2026-11-17: thôi DM cá nhân; tách theo quỹ — mỗi
// kênh chỉ thấy quỹ của mình; thẻ gọn, không icon). Kênh = _books.<sổ>.kenhBaoCao. Tiêu đề thẻ = link Sheet của sổ.
const MAU_THE = 0x2E7D5B;
const nguonCua = (book) => SOURCES.filter((src) => src.book === book);
const theSo = (book, tieuDe, fields, them = {}) => ({ embeds: [{ title: `${BOOKS[book].label} · ${tieuDe}`, url: `https://docs.google.com/spreadsheets/d/${BOOKS[book].sheetId}`,
  color: MAU_THE, fields, ...them }] });
export const theNgay = (book, s, ngay) => theSo(book, ngay, nguonCua(book).map((src) => {
  const q = s[src.key];
  return { name: src.label, value: [`Thu **${vnd(q.thu)}đ** · Chi **${vnd(q.chi)}đ**`, `Tồn quỹ **${vnd(q.ton)}đ**`,
    `-# ${src.hoanMoiChi ? "Chưa hoàn ứng" : "Có HĐ chưa hoàn ứng"}: ${vnd(q.coUnpaid)}đ (${q.coUnpaidCount} khoản)`].join("\n") };
}), { footer: { text: 'Nhắc tick cột "Đã hoàn ứng" khi công ty hoàn tiền cho quỹ' } });
// Tổng kết tuần trống của một sổ: mỗi quỹ một ô tồn quỹ.
export const theTuan = (book, s, tuan) => theSo(book, `tuần ${khoangChu(tuan.tu, tuan.den)}`,
  nguonCua(book).map((src) => ({ name: src.label, value: `Tồn quỹ **${vnd(s[src.key].ton)}đ**` })), { description: "Tuần này không phát sinh thu/chi." });
// Thẻ → chữ (in --dry, log).
export const chuThe = (t) => t.embeds.flatMap((e) => [e.title, e.description, ...e.fields.flatMap((f) => [f.name, f.value]), e.footer?.text]).filter(Boolean).join("\n");
export async function dangKenh(kenhId, tin) {
  const r = await fetch(`${API}/channels/${kenhId}/messages`, { method: "POST", headers: { Authorization: `Bot ${TOKEN()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ...tin, allowed_mentions: { parse: [] } }) });
  if (!r.ok) throw new Error(`Đăng kênh ${kenhId} lỗi ${r.status} — bot sổ quỹ có quyền Send Messages + Embed Links ở kênh này chưa?`);
}

// DM một người → id kênh DM (lệnh bao_cao_quy so với kênh đang hỏi).
export async function dm(userId, text) {
  const ch = await (await fetch(`${API}/users/@me/channels`, { method: "POST", headers: { Authorization: `Bot ${TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify({ recipient_id: userId }) })).json();
  if (!ch.id) throw new Error("Không mở được DM tới " + userId);
  const r = await fetch(`${API}/channels/${ch.id}/messages`, { method: "POST", headers: { Authorization: `Bot ${TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify({ content: text }) });
  if (!r.ok) throw new Error("Gửi DM lỗi " + r.status + " tới " + userId);
  return String(ch.id);
}

// docSo / gui / moc / laDry: test thay Sheets, Discord, thư mục mốc tuần (mặc định ~/Bots/.khoa — NGOÀI thư mục khoá admin-ghi).
// Mỗi sổ xét RIÊNG: sổ có phát sinh trong ngày → thẻ ngày vào kênh sổ đó; sổ không phát sinh → im, trừ Chủ nhật mà cả tuần của
// sổ đó trống → thẻ tổng kết tuần (mốc riêng từng sổ). Gửi hỏng → dòng ✗ (chay-dinh-ky.sh DM anh Dũng).
export async function guiBaoCao({ dateArg, now = new Date(), docSo = readBooks, gui = dangKenh, moc = path.join(process.env.HOME || "", "Bots", ".khoa"), laDry = dry } = {}) {
  if (!TOKEN()) die("Thiếu DISCORD_BOT_TOKEN");
  const so = Object.keys(BOOKS).filter((b) => BOOKS[b].kenhBaoCao);
  if (!so.length) die("channels.json: chưa sổ nào trong _books có kenhBaoCao");
  // KHÔNG lấy thẳng ngày trên đồng hồ: lượt cuối ngày trễ qua nửa đêm là báo cáo "Thu 0đ · Chi 0đ" im lặng.
  // reportDayDMY() lùi về hôm trước nếu chạy trong 00:00–05:59 giờ VN; --date= gõ tay thắng tuyệt đối (books.mjs).
  const ngay = dmy(reportDayDMY(now, dateArg));
  if (!sangNgay(ngay)) die("--date phải là dd/mm/yyyy");
  const dang = async (book, tin, ten) => {
    const kenh = BOOKS[book].kenhBaoCao;
    if (laDry) { logLine(`[DRY] sẽ đăng ${ten} vào kênh ${kenh}\n${chuThe(tin)}`); return true; }
    try { await gui(kenh, tin); logLine(`✓ đã đăng ${ten} vào kênh ${kenh}`); return true; } catch (e) { logLine(`✗ ${ten}: ${e.message}`); return false; }
  };
  try {
    const t = await docSo();
    const s = tomTat(t, ngay, ngay), tuan = tuanCua(ngay);
    for (const book of so) {
      const ten = BOOKS[book].label, nguon = nguonCua(book);
      if (nguon.some((src) => s[src.key].soKhoan > 0)) { await dang(book, theNgay(book, s, ngay), `báo cáo ${ten} ${ngay}`); continue; }
      logLine(`${laDry ? "[DRY] " : ""}${ten}: không phát sinh ${ngay} — không đăng báo cáo ngày`);
      if (ngay !== tuan.den) continue; // chưa tới Chủ nhật
      const st = tomTat(t, tuan.tu, tuan.den);
      if (nguon.some((src) => st[src.key].soKhoan > 0)) continue; // tuần có phát sinh: các ngày đó đã có báo cáo ngày
      const f = path.join(moc, `admin-tuan-${toISO(tuan.tu)}-${book}`), tin = theTuan(book, st, tuan);
      if (laDry && existsSync(f)) { logLine(`[DRY] tổng kết tuần ${ten} đã đăng — không đăng lại`); continue; }
      if (laDry) { await dang(book, tin, `tổng kết tuần ${ten}`); continue; }
      // Mốc tạo nguyên tử TRƯỚC khi đăng (lượt chạy lại / chạy tay cùng tuần → không đăng đôi); đăng hỏng → xoá để lượt sau đăng lại.
      mkdirSync(moc, { recursive: true });
      try { writeFileSync(f, "", { flag: "wx" }); } catch (e) {
        if (e.code !== "EEXIST") throw e;
        logLine(`Tổng kết tuần ${ten} ${tuan.tu} đã đăng — không đăng lại`); continue;
      }
      if (!(await dang(book, tin, `tổng kết tuần ${ten}`))) rmSync(f, { force: true });
    }
    logLine("Xong báo cáo " + ngay);
  } catch (e) { die("báo cáo: " + (e?.message ?? e)); }
}

if (LA_CLI) {
  process.chdir(ROOT);
  napBiMat(); // chạy tay trên Mac mini (`--dry`) khỏi tự nạp env; job launchd đã nạp sẵn — không đè biến có sẵn
  guiBaoCao({ dateArg });
}
