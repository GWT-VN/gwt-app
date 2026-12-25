#!/usr/bin/env node
// Tầng ghi sổ (ĐA-FILE): mỗi quỹ/LAD = 1 spreadsheet RIÊNG (id trong channels.json _books).
// Mỗi file có tab sổ (Sổ quỹ / Sổ LAD) + tab _state (dedup msgId ở cột D). Import bởi scanner.mjs.
// Export: date helpers · buildFundRow · buildLADRow · loadProcessed(sheetId) · commit({sheetId,tab,rows,msgIds}).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { google } from "googleapis";
import { getAuthClient } from "../lib/google-auth.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function loadEnv() {
  try {
    for (const line of readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/i);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
    }
  } catch {}
}
loadEnv();

const STATE = "_state";
let _sheets = null;
function sheetsApi() { return (_sheets ||= google.sheets({ version: "v4", auth: getAuthClient() })); }

// ── Ngày ─────────────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
// Ngày HIỆN TẠI theo giờ VN (Dũng chốt 2026-10-12): toISOString().slice(0,10) là ngày UTC → 00:00–06:59 VN ra hôm trước.
const homNayVN = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
export function toISO(s) {
  if (!s) return homNayVN();
  const str = String(s).trim();
  let m = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return homNayVN();
}
export function toDMY(s) { const i = toISO(s); return `${i.slice(8, 10)}/${i.slice(5, 7)}/${i.slice(0, 4)}`; }
// ── Ngày của BÁO CÁO = "ngày vừa xong", KHÔNG phải "ngày trên đồng hồ" ───────
// Cron GitHub trễ 1-2 tiếng CÓ HỆ THỐNG (đo 15/07/2026: chấm công 1h11 · sổ quỹ 1h21 · kho 1h54).
// Lượt báo cáo cuối ngày trễ qua nửa đêm → ngày-trên-đồng-hồ sang ngày mới → lọc `dmy(row[1]) === todayDMY`
// không khớp dòng nào → DM báo "Thu 0đ · Chi 0đ" dù cả ngày có giao dịch, job vẫn XANH (đã xảy ra thật
// lúc 00:18 ngày 16/07/2026). Không ai đặt lịch báo cáo lúc 3 giờ sáng ⇒ chạy trong 00:00–05:59 giờ VN
// chắc chắn là lượt cuối ngày bị trễ ⇒ báo cáo cho NGÀY HÔM TRƯỚC. Guard này gánh cả phần đuôi: GitHub
// trễ 4-5 tiếng vẫn ra đúng ngày. Lịch cron cuối đã dời về 20:30 VN → còn ~2 tiếng đệm tới nửa đêm.
// HÀM THUẦN: `now` là tham số (không tự đọc đồng hồ) để test bằng Date giả. Đọc/ghi theo giờ MÁY —
// workflow ép TZ=Asia/Ho_Chi_Minh nên giờ máy = giờ VN.
export const REPORT_ROLLBACK_HOUR = 6;
export function reportDayDMY(now = new Date(), dateArg) {
  if (dateArg) return dateArg; // --date= gõ tay THẮNG tuyệt đối: người chỉ định ngày thì tôn trọng.
  const d = new Date(now.getTime());
  if (d.getHours() < REPORT_ROLLBACK_HOUR) d.setDate(d.getDate() - 1); // setDate tự lùi qua tháng/năm.
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
export function toThang(s) { const i = toISO(s); return `${i.slice(0, 4)}.${i.slice(5, 7)}`; }

// ── Dấu ngăn tham số công thức PHỤ THUỘC LOCALE CỦA SHEET ────────────────────
// Google parse công thức gửi qua API **theo locale của spreadsheet**, không theo một chuẩn cố định:
// locale có dấu thập phân là "," (vi_VN, de_DE…) thì dấu ngăn tham số là ";"; locale dấu thập phân "."
// (en_US…) thì là ",". Ghi sai dấu → ô ra "#ERROR!" (đo thật 16/07/2026 trên sheet vi_VN). Không có
// đường vòng: `values.update/append` (USER_ENTERED) lẫn `batchUpdate/updateCells` + `formulaValue`
// đều parse theo locale.
// KHÔNG hardcode ";" — đó chỉ là đổi giả định "',' luôn đúng" lấy giả định "';' luôn đúng". Sheet mới
// Google mặc định en_US; ai tạo sheet mà quên đổi locale là "#ERROR!" quay lại. Bot phải HỎI SHEET.
// Suy dấu từ dấu thập phân của locale (Intl) thay vì liệt kê danh sách locale — danh sách sẽ mục.
const ARG_SEP = "\u001F"; // placeholder trong công thức mẫu; commit() thay bằng dấu thật của sheet.
export function sepForLocale(locale) {
  const tag = String(locale || "en_US").replace(/_/g, "-");
  let dec = ".";
  try { dec = new Intl.NumberFormat(tag).format(1.1).charAt(1); } catch { dec = "."; }
  return dec === "," ? ";" : ",";
}
const _sepCache = new Map(); // sheetId → sep. Tra 1 lần/sheet/tiến trình, không gọi API mỗi dòng.
export async function argSepFor(sheetId) {
  if (_sepCache.has(sheetId)) return _sepCache.get(sheetId);
  const r = await sheetsApi().spreadsheets.get({ spreadsheetId: sheetId, fields: "properties.locale" });
  const sep = sepForLocale(r.data?.properties?.locale);
  _sepCache.set(sheetId, sep);
  return sep;
}
// Thay placeholder trong MỌI ô công thức của rows. Hàm THUẦN (test được không cần mạng).
export function localizeRows(rows, sep) {
  return rows.map((row) => row.map((v) => (typeof v === "string" && v.includes(ARG_SEP) ? v.split(ARG_SEP).join(sep) : v)));
}

// ── Builders (khớp schema build-drive-tree.mjs) ──────────────────────────────
// Tab quỹ (13 cột): STT·Ngày·Diễn giải·Người·Hóa đơn·Thu·Chi·Tồn quỹ·Đã hoàn ứng·Ngày hoàn·Link chứng từ·Link hóa đơn·Ghi chú
// Tồn quỹ = ΣThu(F) − ΣChi(G) cộng dồn. Dòng Thu → Hóa đơn/Đã-hoàn-ứng = "—". Dòng Chi CÓ HĐ → "Chưa".
// Dấu ngăn = ARG_SEP (placeholder) — buildFundRow ĐỒNG BỘ (route() gọi nó, route() không async được),
// mà dấu thật chỉ biết sau khi hỏi sheet. commit() thay ở biên ghi. Placeholder sót lại → "#ERROR!"
// (lỗi KÊU TO), không bao giờ ra số sai im lặng.
// Đầu dải là INDEX($F:$F;2), KHÔNG neo $F$2: xoá dòng 2 của tab (chuyển/xoá khoản đầu sổ) làm mọi "$F$2" thành #REF! →
// cả cột Tồn hỏng (sự cố sổ chị Trang 2026-10-27). INDEX luôn trỏ dòng 2 hiện tại.
const TON_FUND = `=SUM(INDEX($F:$F${ARG_SEP}2):INDEX($F:$F${ARG_SEP}ROW()))-SUM(INDEX($G:$G${ARG_SEP}2):INDEX($G:$G${ARG_SEP}ROW()))`;
// `=ROW()-1` (cột STT) không có dấu ngăn → không đụng tới.
// hoanMoiChi ("Quỹ chị Trang" — tiền chị tự ứng): MỌI dòng Chi → "Chưa", không cần HĐ "Có".
export function buildFundRow({ loai = "chi", ngay, dienGiai, nguoi = "", hoaDon = "Không", amount = 0, link = "", linkHD = "", ghiChu = "", hoanMoiChi = false }) {
  const isThu = loai === "thu";
  const hd = isThu ? "—" : (hoaDon || "Không");
  const daHoan = isThu ? "—" : (hoanMoiChi || hd === "Có" ? "Chưa" : "—");
  const n = Number(amount) || "";
  return [
    "=ROW()-1", toDMY(ngay), dienGiai || "", nguoi || "", hd,
    isThu ? n : "", isThu ? "" : n,
    TON_FUND, daHoan, "", link || "", linkHD || "", ghiChu || "",
  ];
}
// Tab LAD (9 cột): STT·Ngày·Nội dung·Số tiền·Người trả hộ·Link chứng từ·Đã thu về quỹ·Ngày thu·Ghi chú
export function buildLADRow({ ngay, noiDung, soTien, nguoiTraHo = "", link = "", ghiChu = "" }) {
  return ["=ROW()-1", toDMY(ngay), noiDung || "", Number(soTien) || "", nguoiTraHo, link || "", "Chưa", "", ghiChu || ""];
}

// ── dedup (messageId ở _state!D) ─────────────────────────────────────────────
export async function loadProcessed(sheetId) {
  const sheets = sheetsApi();
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `${STATE}!D2:D` });
  return new Set((r.data.values || []).map((x) => String(x[0] || "").trim()).filter(Boolean));
}

// ── Dòng sổ đã có (chặn ghi trùng — scanner.chanTrung) ─────────────────────
// Đọc B..I (Ngày·Diễn giải·Người·Hóa đơn·Thu·Chi·Tồn·Đã hoàn ứng) của MỌI tab, kèm số dòng (dong) + trạng thái hoàn (hoan), trong một lệnh batchGet. UNFORMATTED + SERIAL: số là số, ngày là
// số serial (bot ghi USER_ENTERED nên ngày thành serial) — không phụ thuộc định dạng hiển thị/locale của sheet. Chỉ đọc.
export async function docDongSo(sheetId, tabs = []) {
  if (!tabs.length) return [];
  const r = await sheetsApi().spreadsheets.values.batchGet({
    spreadsheetId: sheetId, ranges: tabs.map((t) => `'${t}'!B2:I`), valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER",
  });
  return (r.data.valueRanges || []).flatMap((vr, i) => (vr.values || []).map((row, j) => ({ ...dongSoTuO(tabs[i], row), dong: j + 2, hoan: String(row[7] ?? "").trim() })));
}
// THUẦN: một hàng ô B..G → { tab, ngay DD/MM/YYYY ("" nếu không đọc được), dienGiai, nguoi, thu, chi }. Ngày gõ tay dạng chữ
// "3/10/2026" vẫn đọc; số gõ tay dạng chữ "1.200.000" → 1200000.
export function dongSoTuO(tab, row = []) {
  const [b, c, d, , f, g] = row;
  let ngay = "";
  if (typeof b === "number" && b > 0) {
    const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(b) * 86400000);
    ngay = `${pad(t.getUTCDate())}/${pad(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`;
  } else {
    const m = String(b ?? "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) ngay = `${pad(m[1])}/${pad(m[2])}/${m[3]}`;
  }
  const so = (v) => (typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d]/g, "")) || 0);
  return { tab, ngay, dienGiai: String(c ?? "").trim(), nguoi: String(d ?? "").trim(), thu: so(f), chi: so(g) };
}

const REP = "_rep";
// Danh sách "đã rep" TÁCH khỏi "đã ghi sổ": tin ⚠️ KHÔNG được đánh dấu đã-xử-lý (để người ta
// sửa thẳng tin cũ là bot ghi nhận), nhưng cũng không được rep lại mỗi lần chạy.
// 3 CỘT: A=MsgId (tin NGƯỜI gõ) · B=RepMsgId (tin rep của CHÍNH BOT) · C=Reason (lý do lúc rep).
// Cột B sinh ra để scanner XOÁ được tin rep khi tin gốc được sửa đúng và đã vào sổ — rep nói "CHƯA vào sổ"
// mà khoản đã ✅ là hai tín hiệu mâu thuẫn trên cùng một khoản; ai đọc rep sẽ gửi lại tin mới → ghi 2 dòng.
// Cột C sinh ra để biết LÝ DO CÓ ĐỔI KHÔNG: không lưu lý do thì "đã rep rồi thì thôi" khoá luôn tin ở
// hướng dẫn đầu tiên, người sửa xong lỗi A lộ lỗi B sẽ không bao giờ được báo B (xem nenRep ở scanner.mjs).
// KHÔNG bao giờ ghi công thức vào tab này: công thức gửi qua API parse theo LOCALE của sheet (xem
// ARG_SEP ở trên) — _rep là dữ liệu trần, đừng kéo cả tầng đó vào đây.
// Dòng CŨ thiếu cột B/C → "" → caller bỏ qua bước xoá (không đoán id) và rep lại một lần cho khớp lý do.
// Cùng msgId có thể có NHIỀU dòng (mỗi lần đổi lý do thêm một dòng) → dòng SAU đè dòng trước, vì append
// luôn ghi xuống cuối bảng nên dòng cuối là trạng thái mới nhất.
export async function loadRepped(sheetId) {
  const sheets = sheetsApi();
  try {
    const r = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `${REP}!A2:C` });
    // Map (không Set): `.has(msgId)` giữ nguyên hợp đồng cũ; `.get(msgId)` → { repMsgId, reason }.
    const m = new Map();
    for (const row of r.data.values || []) {
      const msgId = String((row || [])[0] || "").trim();
      if (!msgId) continue;
      m.set(msgId, {
        repMsgId: String((row || [])[1] || "").trim(), // dòng thiếu cột → undefined → ""
        reason: String((row || [])[2] || "").trim(),
      });
    }
    return m;
  } catch { return new Map(); }
}
// entries: [{ msgId, repMsgId, reason }] (chấp cả chuỗi msgId trần → hai cột sau rỗng).
export async function markRepped(sheetId, entries = []) {
  const rows = entries
    .map((e) => (typeof e === "string" ? { msgId: e } : e || {}))
    .filter((e) => e.msgId)
    .map((e) => [String(e.msgId), e.repMsgId ? String(e.repMsgId) : "", e.reason ? String(e.reason) : ""]);
  if (!rows.length) return { written: 0 };
  // Ghi ĐỦ HÀNG 3 cột vào A:C — cùng luật với _state!A:D (xem commit() bên dưới):
  // `values.append` dùng range để DÒ BẢNG rồi ghi từ **cột đầu của BẢNG**, không phải cột đầu của range.
  // Nên KHÔNG bao giờ append thẳng "C:C" để mong rơi vào cột C — nó rơi về cột A và hỏng IM LẶNG.
  await sheetsApi().spreadsheets.values.append({
    spreadsheetId: sheetId, range: `${REP}!A:C`,
    valueInputOption: "RAW", insertDataOption: "OVERWRITE", requestBody: { values: rows },
  });
  return { written: rows.length };
}

// ── commit: ghi 1 sheet (1 tab) + đánh dấu đã xử lý ──────────────────────────
export async function commit({ sheetId, tab, rows = [], msgIds = [] }, { sheets = sheetsApi(), sep } = {}) {
  const written = {};
  if (rows.length) {
    // Thay dấu ngăn tham số theo LOCALE CỦA CHÍNH SHEET NÀY, ngay trước khi ghi: đây là chỗ duy nhất
    // vừa async vừa biết sheetId. Hỏi hỏng (mất quyền / Sheets 5xx) → ném → scanner không ✅, quét lại
    // lượt sau. Thà không ghi còn hơn ghi "#ERROR!" đè lên sổ thật.
    const localized = localizeRows(rows, sep ?? await argSepFor(sheetId));
    // Ghi vào dòng NGAY DƯỚI dòng cuối có dữ liệu (B:M — bỏ cột A vì STT là công thức), bằng values.update đúng địa chỉ.
    // KHÔNG dùng values.append: nó "dò bảng" từ A1 và dừng ở dòng trống đầu tiên giữa sổ — vụ bot Zalo 19/10/2026 (cùng khuôn
    // books.mjs, NP-Bot-Chi-Phi aa78a0b): một dòng bị xoá trắng, append OVERWRITE ghi 5 khoản liền ĐÈ lên đúng dòng đó, mất 4
    // khoản đã ✅. values.get bỏ dòng trống ở CUỐI nhưng giữ dòng trống ở giữa → length = số thứ tự dòng cuối có dữ liệu.
    // Đọc-rồi-ghi không nguyên tử: phiên MCP và lượt định kỳ đều ghi dưới khoá chung admin-ghi (chung/khoa.mjs) nên không đua.
    const da = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `'${tab}'!B:M` });
    const dau = (da.data.values || []).length + 1;
    // values.update không tự nới lưới như append → chạm đáy (mặc định 1000 dòng) thì thêm dòng trước.
    const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId, fields: "sheets.properties(sheetId,title,gridProperties.rowCount)" });
    const p = (meta.data.sheets || []).find((s) => s.properties?.title === tab)?.properties;
    const thieu = dau + rows.length - 1 - (p?.gridProperties?.rowCount ?? Infinity);
    if (thieu > 0) await sheets.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ appendDimension: { sheetId: p.sheetId, dimension: "ROWS", length: thieu + 100 } }] } });
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId, range: `'${tab}'!A${dau}`,
      valueInputOption: "USER_ENTERED", requestBody: { values: localized },
    });
    written[tab] = rows.length;
  }
  // Ghi ĐỦ 4 cột vào A:D — KHÔNG append thẳng vào D:D.
  // `values.append` dùng range để DÒ BẢNG, rồi ghi từ cột ĐẦU CỦA BẢNG, không phải cột đầu của range.
  // Header _state trải A1:D1 (khối liền) → bảng là A:D → append "D:D" vẫn rơi xuống cột A, trong khi
  // loadProcessed đọc D2:D → dedup trả 0, mỗi lượt cron ghi lại toàn bộ cửa sổ 7 ngày (đo thật 2026-07-15).
  // (Đối chứng: `_rep` chỉ có header 1 cột → bảng là A:A → append A:A rơi đúng cột A. Đừng đổi.)
  const ts = new Date().toISOString();
  const ids = msgIds.filter(Boolean).map((id) => [ts, "", "", String(id)]);
  if (ids.length) {
    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId, range: `${STATE}!A:D`,
      valueInputOption: "RAW", insertDataOption: "OVERWRITE",
      requestBody: { values: ids },
    });
  }
  return { written };
}

// ── Xoá 1 DÒNG trong sổ (sửa chữa chạy tay) ──────────────────────────────────
// Dùng khi bot đã ghi nhầm một dòng theo luật cũ (ca 14/08/2026: tin dặn dò có "210k" bị ghi thành khoản chi).
// 🔴 XOÁ DÒNG SỔ TIỀN LÀ KHÔNG LÙI ĐƯỢC → hàm này BẮT BUỘC đối chiếu trước khi xoá:
//   • số tiền (Thu hoặc Chi) phải khớp `expectAmount`
//   • ngày phải khớp `expectDMY` nếu truyền
// Lệch một thứ là NÉM LỖI kèm nội dung dòng thật, không xoá. Vì sao cần: số dòng có thể LỆCH bất cứ lúc nào
// (ai đó chèn/xoá dòng tay giữa lúc mình đọc và lúc mình xoá) — xoá theo số dòng trần là cách mất dòng đúng.
// Công thức KHÔNG cần sửa sau khi xoá: STT là `=ROW()-1` và Tồn quỹ dùng INDEX(...ROW()) nên tự co lại. NGOẠI LỆ: dòng ghi
// TRƯỚC 2026-10-27 còn công thức neo $F$2 — xoá DÒNG 2 trên tab cũ là các dòng đó ra #REF! (viết lại cột H bằng TON_FUND).
export async function xoaDongSo({ sheetId, tab, rowNum, expectAmount, expectDMY = null, dry = false }) {
  const sheets = sheetsApi();
  const rng = `'${tab}'!A${rowNum}:M${rowNum}`;
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: rng, valueRenderOption: "FORMATTED_VALUE" });
  const row = (r.data.values || [])[0];
  if (!row) throw new Error(`dòng ${rowNum} của tab '${tab}' RỖNG — không xoá`);
  const soTu = (v) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;   // "210.000" / "210,000" → 210000
  const ngay = String(row[1] ?? "").trim(), dienGiai = String(row[2] ?? "").trim();
  const thu = soTu(row[5]), chi = soTu(row[6]);
  const mota = `Ngày ${ngay} · Thu ${thu} · Chi ${chi} · "${dienGiai}"`;
  if (thu !== expectAmount && chi !== expectAmount)
    throw new Error(`KHÔNG khớp số tiền (chờ ${expectAmount}) tại dòng ${rowNum} → ${mota}. Dừng, không xoá.`);
  if (expectDMY && ngay !== expectDMY)
    throw new Error(`KHÔNG khớp ngày (chờ ${expectDMY}) tại dòng ${rowNum} → ${mota}. Dừng, không xoá.`);
  if (dry) return { dry: true, rowNum, mota };
  // gid của tab (deleteDimension đòi sheetId nội bộ, không phải tên tab).
  const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId, fields: "sheets.properties" });
  const gid = meta.data.sheets.find((s) => s.properties.title === tab)?.properties?.sheetId;
  if (gid == null) throw new Error(`không tìm thấy tab '${tab}'`);
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: sheetId,
    requestBody: { requests: [{ deleteDimension: { range: { sheetId: gid, dimension: "ROWS", startIndex: rowNum - 1, endIndex: rowNum } } }] },
  });
  return { deleted: true, rowNum, mota };
}

// ── Sửa Diễn giải / Ghi chú của 1 dòng (sửa chữa chạy tay) ───────────────────
// Dùng khi bot ghi ĐÚNG TIỀN nhưng chữ xấu/sai (ca 14/08/2026: nhánh $ để lại rác "Gói Pro Supabase - + -
// Tổng"). Nhẹ hơn xoaDongSo: chỉ đụng 2 ô CHỮ (C = Diễn giải, M = Ghi chú), KHÔNG đụng số tiền/công thức.
// Vẫn đối chiếu NGÀY trước khi ghi đè — số dòng có thể lệch nếu ai đó chèn/xoá dòng tay.
export async function suaDongSo({ sheetId, tab, rowNum, expectDMY, dienGiai, ghiChu, dry = false }) {
  const sheets = sheetsApi();
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `'${tab}'!A${rowNum}:M${rowNum}`, valueRenderOption: "FORMATTED_VALUE" });
  const row = (r.data.values || [])[0];
  if (!row) throw new Error(`dòng ${rowNum} của tab '${tab}' RỖNG — không sửa`);
  const ngay = String(row[1] ?? "").trim();
  const cu = { dienGiai: String(row[2] ?? "").trim(), ghiChu: String(row[12] ?? "").trim() };
  if (expectDMY && ngay !== expectDMY)
    throw new Error(`KHÔNG khớp ngày (chờ ${expectDMY}, thấy ${ngay}) tại dòng ${rowNum} → "${cu.dienGiai}". Dừng, không sửa.`);
  if (dry) return { dry: true, rowNum, cu, moi: { dienGiai, ghiChu } };
  // Ghi 2 ô rời (C và M) — KHÔNG ghi cả dải A:M, kẻo đè mất công thức STT/Tồn quỹ và các cột người nhập tay
  // (Đã hoàn ứng, Ngày hoàn, Link hóa đơn). RAW: chữ thuần, không cho Sheets diễn giải thành công thức/ngày.
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: sheetId,
    requestBody: {
      valueInputOption: "RAW",
      data: [
        { range: `'${tab}'!C${rowNum}`, values: [[dienGiai]] },
        { range: `'${tab}'!M${rowNum}`, values: [[ghiChu]] },
      ],
    },
  });
  return { updated: true, rowNum, cu, moi: { dienGiai, ghiChu } };
}

// CLI nhẹ: ping <sheetId> | processed <sheetId>
if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  (async () => {
    const [cmd, sheetId] = process.argv.slice(2);
    if (cmd === "ping" && sheetId) {
      const m = await sheetsApi().spreadsheets.get({ spreadsheetId: sheetId });
      console.log(JSON.stringify({ ok: true, title: m.data.properties.title, tabs: m.data.sheets.map((s) => s.properties.title) }, null, 2));
    } else if (cmd === "processed" && sheetId) {
      console.log(JSON.stringify({ count: (await loadProcessed(sheetId)).size }));
    } else {
      console.log("Dùng: node books.mjs ping <sheetId> | processed <sheetId>");
    }
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
