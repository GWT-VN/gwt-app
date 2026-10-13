#!/usr/bin/env node
// 🕘 Chấm công (attendance) — tính năng độc lập, dùng chung bot nhưng kênh + sổ riêng.
// Hạ tầng dùng chung lấy từ ../lib (google-auth, discord). KHÔNG import gì của expense.
//
// KIẾN TRÚC (cập nhật 2026-06-30 — bố cục NGANG, sheet chung theo nhóm):
//   • MỖI NHÓM (intern / official) = 1 file Google Sheet CHUNG + 1 folder "Ảnh minh chứng" chung,
//     khai báo trong members.json → roots.<type> = { folderId, sheetId, imageRootId }.
//   • MỖI NGƯỜI = 1 TAB trong sheet chung của nhóm (members[].tab = tên người).
//     Ảnh của người = imageRootId/<Tên>/<MM-YYYY>/<DD>/  (members[].imageFolderId = folder theo tên).
//   • Trong mỗi tab: các BẢNG THEO THÁNG XẾP NGANG (trái→phải). Mỗi tháng = 1 KHỐI cột rộng ncol,
//     cách nhau 1 cột chừa (strideOf = ncol+1). Khối thứ k bắt đầu ở cột k*stride.
//       dòng 1 banner merge "Tháng N"  →  dòng 2 header  →  dòng 3+ dữ liệu  →  (intern) dòng "Tổng tiền".
//     Tháng mới thêm về bên PHẢI. Các khối có độ dài độc lập (không chèn dòng cả sheet).
//   • Cột intern (7): A Ngày · Giờ vào · Giờ ra · Số giờ · Link · Note · Gửi ảnh trễ.  (bỏ mọi cột tiền 2026-07-18)
//     Cột official (8): … · Làm đủ giờ · Link · Note · Gửi ảnh trễ (không có tiền). Offset trong schemaFor().
//     Note tự điền "Thiếu ảnh check-in/out" khi 1 ngày chỉ có 1 chiều.
//   • Đối soát THUẦN NODE, không cần vision: cú pháp text (ngày · check in/out · giờ),
//     không phụ thuộc thứ tự/dấu cách; giờ chấp nhận cả ":" và "h" (17h30). Tin nhiều dòng → nhiều bản ghi.
//   • Cấu trúc CŨ (mỗi người 1 file Sheet dọc) lưu ở members[].legacy; lệnh `migrate-legacy` chuyển sang mới.
//
// Cách dùng (CHẠY TỪ THƯ MỤC GỐC "Tool Discord"):
//   node cham-cong/chamcong.mjs read [afterId]
//   node cham-cong/chamcong.mjs parse "25/6 - checkin - 8:12"
//   node cham-cong/chamcong.mjs run [--month=6] [--year=2026] [--quiet] [--no-state] [--only=id,id] [--all-history]
//     --month/--year: chỉ xử lý bản ghi thuộc tháng/năm đó.  --quiet: không react/reply (dùng khi backfill).
//     --no-state: không đọc/ghi con trỏ & danh sách đã xử lý (chạy thử, idempotent).
//     --only=<discord userId,…>: CHỈ xử lý tin của những người này, người khác bỏ qua im lặng.
//       Backfill người vào muộn: --no-state --all-history --quiet --month=8 --year=2026 --only=<id>
//       — hẹp đúng người cần thay vì ghi đè cả tháng của mọi người.
//     --all-history: đọc TOÀN BỘ lịch sử kênh. Không có cờ này, discord.mjs chỉ lấy 7 NGÀY
//       gần nhất — backfill tháng cũ sẽ chạy xanh mà không lấy được gì (đo thật 2026-09-03).
//   node cham-cong/chamcong.mjs sync-supabase [--month=M --year=Y] [--dry]
//     --dry: đọc sheet + dựng bản ghi nhưng KHÔNG ghi Supabase, chỉ in ra để soi trước.
//     Đẩy công ngày (tháng đó + tháng trước, mặc định tháng nay) từ Sheet → bảng Supabase
//     cham_cong/cham_cong_nguoi. Cần SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (xem sb.mjs).
//
// Cần trong .env: DISCORD_BOT_TOKEN, ATTENDANCE_CHANNEL_ID. (Sheet/Drive ID trong members.json.)

import { readFileSync, createReadStream, writeFileSync, mkdirSync } from "node:fs";
import { writeFile as writeFileP } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { google } from "googleapis";
import { getAuthClient } from "../lib/google-auth.mjs";
import { upsertChamCong, upsertNguoi } from "./sb.mjs";
import { coChuBu, laChuXacNhanBu } from "../lib/discord.mjs";

const TAB = "Sheet1"; // chỉ dùng cho stateSheet (con trỏ + danh sách đã xử lý)
const OFFICIAL_FULL_HOURS = 9; // >= 9 giờ → "Đủ"
// Báo cáo mặc định: chạy buổi tối (>= giờ này) → HÔM NAY; chạy sáng/trưa (chạy bù sau khi lỡ 23:30) → HÔM QUA.
const REPORT_CUTOFF_HOUR = 20;
// MỐC BẮT ĐẦU NHẮC (YYYYMMDD, so bằng dkey): lệnh `nhac` KHÔNG nhắc gì về ngày TRƯỚC mốc này.
// Lý do: rule đổi hẳn từ 2026-07-18 (bỏ imageOnly, giờ thuần 24h, bỏ chấm hộ "2kt") — đào lại
// dữ liệu cũ sẽ nhắc dồn hàng loạt việc thuộc rule cũ, làm phiền mọi người vô ích.
const MOC_BAT_DAU_NHAC = 20260718;
// Bù chấm lùi quá NGƯỠNG này (ngày) thì KHÔNG GHI dòng đó, hỏi lại trước (Dũng chốt 2026-10-13: "Đổi luật ngày lệch xa
// thành hỏi lại trước" — ca thật: gõ "13/9…" ngày 13/10, ý 13/10, từng vào sổ tháng 9). Người xác nhận bằng chữ "bù" trong
// tin, hoặc TRẢ LỜI "bù" vào tin / vào lời nhắc → ghi như cũ. Bù 1-7 ngày (tan ca xong hôm sau mới gửi ảnh) ghi thường.
const NGUONG_BU_LUI = 7;
// Cửa sổ của lệnh `nhac` (00:30): xét tin gửi trong N×24h gần nhất. Đường từng tin dùng CÙNG cửa sổ cho nhắc + quét bù —
// nhắc tin cũ hơn thì 00:30 không thấy lỗi của nó (xoá oan lời nhắc hoặc bỏ treo mãi).
export const NHAC_NGAY = 4;
// Chỉ số cột 0-based → ký tự A1 (hỗ trợ >26: 26→AA) vì bố cục NGANG có thể vượt cột Z.
const COL = (i) => { let s = "", n = i + 1; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
// Bề rộng 1 khối tháng = ncol + 1 cột chừa (gap) giữa các tháng.
const strideOf = (schema) => schema.ncol + 1;

// Schema cột theo loại nhân viên. `nComputed` = số cột CÔNG THỨC ngay sau Ra (xem computedFormulas);
// mọi vị trí sau đó suy ra từ nó nên thêm/bớt cột chỉ cần sửa ở đây.
//   intern  : A Ngày · B Vào · C Ra · D Số giờ · E Chi tiết chấm · F Link · G Note · H Gửi ảnh trễ  (8 cột)
//   official: A Ngày · B Vào · C Ra · D Số giờ · E Làm đủ giờ · F Chi tiết chấm · G Link · H Note · I Gửi ảnh trễ  (9 cột)
// "Chi tiết chấm" (2026-07-18): liệt kê MỌI lần chấm trong ngày; Vào/Ra vẫn là sớm nhất/muộn nhất để tính Số giờ.
export function schemaFor(type) {
  if (type === "official") return {
    type: "official",
    headers: ["Ngày làm việc", "Giờ check-in", "Giờ check-out", "Số giờ làm", "Làm đủ giờ", "Chi tiết chấm", "Link minh chứng", "Note", "Gửi ảnh trễ"],
    ncol: 9, nComputed: 2, detailCol0: 5, linkCol0: 6, noteCol0: 7, flagCol0: 8,
  };
  return {
    type: "intern",
    headers: ["Ngày làm việc", "Giờ check-in", "Giờ check-out", "Số giờ làm", "Chi tiết chấm", "Link minh chứng", "Note", "Gửi ảnh trễ"],
    ncol: 8, nComputed: 1, detailCol0: 4, linkCol0: 5, noteCol0: 6, flagCol0: 7,
  };
}
// ── "Chi tiết chấm": gom MỌI lần chấm trong ngày, xếp theo giờ. Dạng: "vào 8:00 · ra 12:00 · vào 13:05"
const DETAIL_SEP = " · ";
export function parseDetail(s) {
  const out = [];
  for (const p of String(s ?? "").split("·")) {
    const m = p.trim().match(/^(vào|ra)\s+(\d{1,2}:\d{2})$/i);
    if (m) out.push({ type: /^vào$/i.test(m[1]) ? "checkin" : "checkout", time: m[2] });
  }
  return out;
}
const fmtDetail = (l) => l.map((x) => `${x.type === "checkin" ? "vào" : "ra"} ${x.time}`).join(DETAIL_SEP);
// Thêm 1 lần chấm vào chuỗi chi tiết sẵn có (bỏ trùng), rồi sắp theo giờ tăng dần.
export function addDetail(cur, type, time) {
  const list = parseDetail(cur);
  const t = String(time ?? "").match(/(\d{1,2}):(\d{2})/);
  if (!t) return fmtDetail(list);
  const hhmm = `${Number(t[1])}:${t[2]}`;
  if (!list.some((x) => x.type === type && toMin(x.time) === toMin(hhmm))) list.push({ type, time: hhmm });
  list.sort((a, b) => toMin(a.time) - toMin(b.time));
  return fmtDetail(list);
}
// Mốc thời gian (ms UTC) khi tin được ĐĂNG lên Discord, suy từ snowflake msgId.
function msgMs(msgId) { try { return Number((BigInt(msgId) >> 22n) + 1420070400000n); } catch { return null; } }
// Cờ "gửi ảnh checkout trễ": (giờ ĐĂNG tin) − (giờ checkout TRÊN ẢNH, giờ VN) > 4h → "⚠️ Trễ Xh".
const LATE_HOURS = 4;
function lateFlag(rec, postMs) {
  if (rec.type !== "checkout" || !postMs) return "";
  const t = String(rec.time).match(/(\d{1,2}):(\d{2})/); if (!t) return "";
  const [d, mo, y] = String(rec.date).split("/").map(Number);
  if (!d || !mo || !y) return "";
  const checkoutUTC = Date.UTC(y, mo - 1, d, Number(t[1]) - 7, Number(t[2])); // ảnh giờ VN → UTC
  const diffH = (postMs - checkoutUTC) / 3600000;
  return diffH > LATE_HOURS ? `⚠️ Trễ ${diffH.toFixed(1)}h` : "";
}
// Công thức các cột TÍNH (Số giờ [+ official: Làm đủ giờ]) cho dòng r, KHỐI bắt đầu ở cột c (0-based).
//   Số giờ = c+3. Intern KHÔNG còn cột tiền → chỉ 1 công thức Số giờ.
function computedFormulas(schema, c, r) {
  const B = COL(c + 1), C = COL(c + 2), D = COL(c + 3);
  const fD = `=IF(OR($${B}${r}="",$${C}${r}=""),"",($${C}${r}-$${B}${r})*24)`;
  if (schema.type === "official") {
    return [fD, `=IF($${D}${r}="","",IF($${D}${r}>=${OFFICIAL_FULL_HOURS},"Đủ","Không"))`];
  }
  return [fD];
}

// Định dạng khớp 100% file mẫu Duy Hòa.
const BANNER_FMT = { backgroundColor: { red: 0.41568628, green: 0.65882355, blue: 0.30980393 }, horizontalAlignment: "CENTER", wrapStrategy: "WRAP", textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, fontFamily: "Calibri", fontSize: 14, bold: true } };
const HEADER_FMT = { backgroundColor: { red: 0.5764706, green: 0.76862746, blue: 0.49019608 }, horizontalAlignment: "CENTER", wrapStrategy: "WRAP", textFormat: { fontFamily: "Calibri", fontSize: 12, bold: true } };
const DATA_FMT = { backgroundColor: { red: 0.8509804, green: 0.91764706, blue: 0.827451 }, wrapStrategy: "WRAP", textFormat: { fontFamily: "Calibri" } };
const TOTAL_LABEL = "Tổng tiền";
const ABSENT_NOTE = "Nghỉ"; // Note dòng NGHỈ (T2-T6 không chấm công) — quản lý sửa thành "ốm"/"xin nghỉ".
// Nhãn các dòng TỔNG HỢP cuối mỗi khối tháng (để bộ đọc dữ liệu dừng đúng chỗ).
const SUMMARY_WORKED = "Số ngày đi làm";   // = số ngày có giờ check-in
const SUMMARY_LATE = "Số ngày đi muộn";    // = số ngày giờ check-in > 9:00
const SUMMARY_OFF = "Số ngày nghỉ";        // = số ngày có Ngày nhưng KHÔNG vào & KHÔNG ra
const FOOTER_LABELS = new Set([TOTAL_LABEL, SUMMARY_WORKED, SUMMARY_LATE, SUMMARY_OFF]);
const isFooter = (v) => FOOTER_LABELS.has(String(v ?? "").trim());
const TOTAL_FMT = { backgroundColor: { red: 0.5764706, green: 0.76862746, blue: 0.49019608 }, wrapStrategy: "WRAP", textFormat: { fontFamily: "Calibri", bold: true } };
const BORDER = { style: "SOLID", width: 1 };
const ALL_BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };
const BLUE = { red: 0.066, green: 0.333, blue: 0.8 };
const MIME_BY_EXT = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".heic": "image/heic" };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
// Chạy CLI hay bị import làm thư viện (MCP): thư viện thì fail() NÉM lỗi thay vì thoát process.
const LA_CLI = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
let RATE = { interns_per_hour: 25000, vat_divisor: 0.9 };

function out(o) { process.stdout.write(JSON.stringify(o) + "\n"); }
function fail(m) {
  if (LA_CLI) { process.stderr.write(JSON.stringify({ error: m }) + "\n"); process.exit(1); }
  throw new Error(m);
}
function pad(n) { return String(n).padStart(2, "0"); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function loadConfig() {
  try { return JSON.parse(readFileSync(path.join(__dirname, "members.json"), "utf8")); }
  catch (e) { fail("Không đọc được members.json: " + (e?.message ?? e)); }
}

// Retry có backoff cho lỗi rate-limit/tạm thời (429/403 rate / 5xx).
async function retry(fn, tries = 7) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      const code = e?.code ?? e?.response?.status;
      const retriable = code === 429 || code === 403 || (typeof code === "number" && code >= 500);
      if (!retriable || i >= tries - 1) throw e;
      await sleep(Math.min(60000, 1000 * 2 ** i));
    }
  }
}
const vGet = (s, p) => retry(() => s.spreadsheets.values.get(p));
const vUpdate = (s, p) => retry(() => s.spreadsheets.values.update(p));
const vAppend = (s, p) => retry(() => s.spreadsheets.values.append(p));
const bUpdate = (s, p) => retry(() => s.spreadsheets.batchUpdate(p));
const ssGet = (s, p) => retry(() => s.spreadsheets.get(p));
const dList = (d, p) => retry(() => d.files.list(p));
const dCreate = (d, p) => retry(() => d.files.create(p));

// ── Mốc NGÀY GỬI TIN (giờ VN) — nền để đối chiếu ngày người dùng gõ ─────────
// Ngày phải lấy theo GIỜ VN chứ không phải UTC: tin gửi 00:10 VN ngày 25/7 nằm ở 17:10Z ngày 24/7,
// tính theo UTC là lệch nguyên một ngày → mọi phép so ngày bên dưới sai theo.
function ngayVN(ts) {
  const d = new Date(Date.parse(ts) + 7 * 3600000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
const mocNgay = (o) => Date.UTC(o.y, o.m - 1, o.d);
// Gõ "31/12" vào ngày 01/01 là HÔM QUA, không phải 364 ngày tới. Chỉ lùi năm khi khoảng cách
// tương lai LỚN (dấu hiệu vắt qua giao thừa); gõ nhầm vài ngày/vài tháng vẫn phải bị chặn là tương lai.
const NGUONG_LUI_NAM = 180;

// ── Bộ đọc cú pháp (không phụ thuộc vị trí; giờ chấp nhận ":" hoặc "h") ───────
// `msgTs` = mốc thời gian tin nhắn (ISO). Ngày người dùng gõ được ĐỐI CHIẾU với ngày gửi tin:
// không ai chấm công cho ngày CHƯA XẢY RA, nên ngày ở tương lai chắc chắn là gõ nhầm → không đọc.
// Ngược lại ngày quá khứ là bù chấm hợp lệ (tan ca xong hôm sau mới gửi ảnh) → ghi vào ĐÚNG ngày đã gõ.
export function parseLine(content, msgTs) {
  const low = String(content ?? "").toLowerCase();
  let type = null;
  // Nhận "check out / check-out / checkout" HOẶC "out" đứng riêng (\bout\b không dính chữ: Minh/binh/xin/in ảnh…). Tương tự "in".
  if (/check\s*[-_ ]*out|\bout\b/.test(low)) type = "checkout";
  else if (/check\s*[-_ ]*in|\bin\b/.test(low)) type = "checkin";
  const dm = low.match(/(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?/); // ngày: "/" hoặc "." (1.6.2026)
  // Giờ tìm trong phần CÒN LẠI sau khi cắt ngày: "6/10: out 18h" từng ra 10:00 ("10:" của ngày), "06/10/2026:" ra 26:00 (2026-10-07).
  const conLai = dm ? low.slice(0, dm.index) + " " + low.slice(dm.index + dm[0].length) : low;
  const tm = conLai.match(/(\d{1,2})\s*[:hg;]\s*(\d{2})?/);       // giờ có ":"/"h"/"g"; PHÚT không bắt buộc (18h = 18:00)
  if (!type || !dm || !tm) return { ok: false, type, hasDate: !!dm, hasTime: !!tm, raw: content };
  // QUY ƯỚC 24H: giờ ghi ĐÚNG như người dùng viết — 9h=9:00, 11h=11:00, 15h=15:00, 18h=18:00.
  //   KHÔNG tự cộng 12 nữa. (Rule cũ "+12 khi checkout <12" khiến tan ca sáng 11h thành 23h.)
  //   Vài tin kiểu 12h trong sổ ("6:18" ý 18:18) là tin CŨ TRƯỚC KHI BOT CHẠY — không theo quy ước hiện hành.
  const h = Number(tm[1]);
  const mm = tm[2] ?? "00";
  const time = `${h}:${mm}`;
  const tin = ngayVN(msgTs);
  const ghi = { y: dm[3] ? (dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3])) : tin.y, m: Number(dm[2]), d: Number(dm[1]) };
  // Không ghi năm mà rơi xa về phía trước ⇒ vắt qua giao thừa, lấy năm trước.
  if (!dm[3] && (mocNgay(ghi) - mocNgay(tin)) / 86400000 > NGUONG_LUI_NAM) ghi.y -= 1;
  const date = `${pad(ghi.d)}/${pad(ghi.m)}/${ghi.y}`;
  const buLui = Math.round((mocNgay(tin) - mocNgay(ghi)) / 86400000);
  // Ngày ở TƯƠNG LAI so với lúc gửi tin: bất khả ⇒ KHÔNG ghi sổ (nếu ghi sẽ mọc dòng ma ở ngày chưa tới,
  // đồng thời ngày làm thật bị khuyết chiều kia → đẻ thêm lời nhắc oan). Nơi gọi nhắc người gõ lại.
  if (buLui < 0) return { ok: false, loi: "tuong-lai", type, date, time, ngayTin: `${pad(tin.d)}/${pad(tin.m)}/${tin.y}`, raw: content };
  return {
    ok: true, type,
    date,
    time,
    month: ghi.m, year: ghi.y,
    buLui,                       // 0 = chấm trong ngày; >0 = bù chấm (nơi gọi tự đặt ngưỡng nhắc xác nhận)
    raw: content,
  };
}
// ── Chặn CHẤM HỘ NHIỀU NGƯỜI ────────────────────────────────────────────────
// Bot chỉ biết NGƯỜI GỬI tin, nên tin kiểu "in 2kt" / "check out linh bình" mà có đủ ngày+giờ
// sẽ được ghi THÀNH CÔNG nhưng CHỈ cho người gửi ⇒ người kia âm thầm thiếu công, không ai biết.
// Quy định: mỗi người tự chấm riêng. Phát hiện được thì KHÔNG ghi, cảnh báo để họ gõ lại.
const boDau = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
// Token tên TRÙNG TỪ THÔNG DỤNG sau khi bỏ dấu → không dùng làm dấu hiệu, kẻo bắt nhầm chat:
//   anh ← "ảnh"(hình) / "anh"(xưng hô) · minh ← "mình" · dung ← "dùng" · nhu ← "như" · thu/chi/ha/my
const TU_KHONG_LAM_TEN = new Set(["anh", "minh", "dung", "nhu", "thu", "chi", "ha", "my"]);
function tenRieng(cfg) {
  return [...new Set((cfg.members ?? []).map((m) => boDau(String(m.name).trim().split(/\s+/).pop())))]
    .filter((t) => t.length >= 3 && !TU_KHONG_LAM_TEN.has(t));
}
export function chamHoNhieuNguoi(content, cfg) {
  const low = boDau(content);
  if (/\b\d+\s*kt\b/.test(low)) return "2kt";                       // "in 2kt", "out 2 kt"
  if (/\bca\s*(2|hai)\b|\b2\s*(nguoi|ban)\b/.test(low)) return "cả 2";
  // Hai tên phải ĐỨNG SÁT nhau (cho phép và/&/,/+ ở giữa): "linh bình", "Linh và Bình".
  // Đòi sát nhau để chat kiểu "...ảnh đấy Bình" (tên rải rác) không bị bắt nhầm.
  const ten = tenRieng(cfg);
  for (const a of ten) for (const b of ten) {
    if (a === b) continue;
    if (new RegExp(`\\b${a}\\s*(?:va|&|,|\\+)?\\s*${b}\\b`).test(low)) return `nhiều tên: ${a} + ${b}`;
  }
  return null;
}

// Tin nhiều dòng → nhiều bản ghi (vd 1 tin có cả checkin lẫn checkout).
export function parseRecords(content, msgTs) {
  const lines = String(content ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const recs = [];
  const seen = new Set();
  for (const line of (lines.length ? lines : [String(content ?? "")])) {
    const r = parseLine(line, msgTs);
    if (!r.ok) continue;
    const k = `${r.type}|${r.date}|${r.time}`;
    if (seen.has(k)) continue;
    seen.add(k); recs.push(r);
  }
  return recs;
}

// Các dòng gõ ngày TƯƠNG LAI trong tin (parseRecords đã loại chúng khỏi danh sách ghi sổ).
// Tách riêng để nơi gọi nhắc ĐÚNG lý do — báo "sai cú pháp" ở đây là đánh đố: cú pháp vốn đúng,
// chỉ mỗi con số ngày là bất khả, người đọc soi cả buổi cũng không thấy sai ở đâu.
export function dongNgayTuongLai(content, msgTs) {
  const lines = String(content ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  const seen = new Set();
  for (const line of (lines.length ? lines : [String(content ?? "")])) {
    const r = parseLine(line, msgTs);
    if (r.ok || r.loi !== "tuong-lai") continue;
    if (seen.has(r.date)) continue;
    seen.add(r.date); out.push(r);
  }
  return out;
}

// ── Bù xa: giữ lại, hỏi trước ───────────────────────────────────────────────
// Tin xác nhận THUẦN: trả lời (reply) mà chỉ là chữ "bù" — không ngày/giờ, không in/out, không ảnh. Thiếu một điều là tin
// chấm công thường, đi đúng đường cũ (fix round 1, I2).
const laTinXacNhanBu = (m) => Boolean(m.replyTo) && !(m.attachments?.length) && laChuXacNhanBu(m.content);
// Tin trả lời "bù" (cùng tác giả) xác nhận tin gốc. Lô tin → Map<id gốc, id tin trả lời> (tin trả lời đầu tiên thắng). Chỉ ghép
// khi gốc có trong lô, còn dòng bù xa bị giữ, và ghi được thật: không chấm hộ, không bị --month / --only loại (fix round 1, M2).
export function xacNhanBu(messages, { cfg, byId, flags = {} }) {
  const theoId = new Map(messages.map((m) => [String(m.id), m]));
  const out = new Map();
  for (const m of messages) {
    if (!laTinXacNhanBu(m)) continue;
    const goc = theoId.get(String(m.replyTo));
    if (!goc || String(goc.authorId) !== String(m.authorId) || out.has(String(goc.id)) || !banGhiSuaLai(goc, cfg)?.conGiu) continue;
    const qg = quyetDinhTin(goc, { cfg, byId, processed: new Set(), flags, xacNhan: new Map([[String(goc.id), String(m.id)]]) });
    if (qg.ket_qua === "ghi" && qg.recs.some((r) => r.buLui > NGUONG_BU_LUI)) out.set(String(goc.id), String(m.id));
  }
  return out;
}
// Tin trả lời vào LỜI NHẮC của bot (lời nhắc đã xoá thì Discord không còn kèm referenced_message): id lời nhắc → id tin gốc
// theo _rep (dòng msg|<gốc> có repMsgId = id lời nhắc). reps = loadReps(). → Map<repMsgId, id gốc>.
export function noiQuaRep(reps) {
  const m = new Map();
  for (const [k, v] of reps) if (v.repMsgId && k.startsWith("msg|")) m.set(String(v.repMsgId), k.slice(4));
  return m;
}
const daXacNhanBu = (m, xacNhan) => coChuBu(m.content) || Boolean(xacNhan?.has(String(m.id)));
// Bản ghi của tin SỬA mà lượt run quét lại: chưa xác nhận thì bỏ dòng bù xa (conGiu = còn dòng bị giữ). Chấm hộ → null.
export function banGhiSuaLai(m, cfg, xacNhan) {
  if (chamHoNhieuNguoi(m.content, cfg)) return null;
  const tat = parseRecords(m.content, m.timestamp);
  const recs = daXacNhanBu(m, xacNhan) ? tat : tat.filter((r) => r.buLui <= NGUONG_BU_LUI);
  return { recs, conGiu: recs.length < tat.length };
}

// ── Sheets ───────────────────────────────────────────────────────────────────
export function getSheets() { return google.sheets({ version: "v4", auth: getAuthClient() }); }
export function getDrive() { return google.drive({ version: "v3", auth: getAuthClient() }); }

export async function getGid(sheets, sheetId, tab) {
  const meta = await ssGet(sheets, { spreadsheetId: sheetId });
  const s = meta.data.sheets.find((x) => x.properties.title === tab) ?? meta.data.sheets[0];
  return s.properties.sheetId;
}

// Bố cục NGANG nới sang phải mỗi tháng; grid tab nhân viên chỉ có sẵn 20-26 cột nên tới khối
// tháng thứ 3-4 là ghi vượt lưới ("Range 'X'!U1 exceeds grid limits. Max columns: 20") → bước
// ghi sổ văng, kéo theo cả sync-supabase không chạy. Trước khi tạo khối mới, nới thêm cột nếu
// thiếu. Chỉ chạy ở nhánh tạo khối mới (1 lần/tháng/người) nên thêm một lần đọc meta không đáng kể.
async function ensureCols(sheets, sheetId, gid, needCols) {
  const meta = await ssGet(sheets, { spreadsheetId: sheetId, fields: "sheets(properties(sheetId,gridProperties.columnCount))" });
  const s = meta.data.sheets.find((x) => x.properties.sheetId === gid);
  const have = s?.properties?.gridProperties?.columnCount ?? 0;
  if (have >= needCols) return;
  await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: [
    { appendDimension: { sheetId: gid, dimension: "COLUMNS", length: needCols - have } },
  ] } });
}

function repeatCellReq(gid, r0, r1, c0, c1, fmt, withBorders) {
  const fields = "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,wrapStrategy)";
  const reqs = [{ repeatCell: { range: { sheetId: gid, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: fmt }, fields } }];
  if (withBorders) reqs.push({ updateBorders: { range: { sheetId: gid, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, ...ALL_BORDERS } });
  return reqs;
}
function nfReq(gid, row0, c0, c1, type, pattern) {
  return { repeatCell: { range: { sheetId: gid, startRowIndex: row0, endRowIndex: row0 + 1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: { numberFormat: { type, ...(pattern ? { pattern } : {}) } } }, fields: "userEnteredFormat.numberFormat" } };
}
// Định dạng 1 dòng dữ liệu của KHỐI bắt đầu ở cột c (0-based).
function dataRowFormatReqs(schema, gid, c, row0) {
  const reqs = [
    ...repeatCellReq(gid, row0, row0 + 1, c, c + schema.ncol, DATA_FMT, true),
    nfReq(gid, row0, c, c + 1, "TEXT"),
    nfReq(gid, row0, c + 1, c + 3, "TIME", "hh:mm"),
    nfReq(gid, row0, c + 3, c + 4, "NUMBER", "0.00"),
  ];
  if (schema.type === "official") {
    // official: cột "Làm đủ giờ" canh giữa (intern không còn cột tiền → không format thêm)
    reqs.push({ repeatCell: { range: { sheetId: gid, startRowIndex: row0, endRowIndex: row0 + 1, startColumnIndex: c + 4, endColumnIndex: c + 5 }, cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } }, fields: "userEnteredFormat.horizontalAlignment" } });
  }
  return reqs;
}

function noteFor(hasIn, hasOut) {
  if (hasIn && !hasOut) return "Thiếu ảnh check-out";
  if (!hasIn && hasOut) return "Thiếu ảnh check-in";
  return "";
}
// So sánh giờ "H:MM" → phút. Nhiều lần chấm/ngày: check-in giữ SỚM nhất, check-out giữ MUỘN nhất.
function toMin(t) { const m = String(t).match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function earlier(a, b) { if (!a) return b; if (!b) return a; return toMin(b) < toMin(a) ? b : a; }
function later(a, b) { if (!a) return b; if (!b) return a; return toMin(b) > toMin(a) ? b : a; }

// Ghi 1 dòng dữ liệu MỚI tại row1, KHỐI bắt đầu ở cột c. Ngày ghi RAW (text); phần còn lại USER_ENTERED.
async function writeDataRow(sheets, sheetId, tab, schema, c, row1, rec) {
  const r = row1;
  const note = rec.type === "absent" ? ABSENT_NOTE : noteFor(rec.type === "checkin", rec.type === "checkout");
  // Vào(c+1) Ra(c+2) ...công thức... Chi-tiết Link("") Note Cờ-gửi-trễ. (absent: vào/ra rỗng → công thức tự ra "")
  const detail = rec.type === "absent" ? "" : addDetail("", rec.type, rec.time);
  const tail = [rec.type === "checkin" ? rec.time : "", rec.type === "checkout" ? rec.time : "", ...computedFormulas(schema, c, r), detail, "", note, lateFlag(rec, rec.postMs)];
  await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}${r}`, valueInputOption: "RAW", requestBody: { values: [[rec.date]] } });
  await vUpdate(sheets, {
    spreadsheetId: sheetId, range: `${tab}!${COL(c + 1)}${r}:${COL(c + schema.flagCol0)}${r}`, valueInputOption: "USER_ENTERED",
    requestBody: { values: [tail] },
  });
}

async function setEvidenceLink(sheets, sheetId, schema, gid, c, row1, url) {
  if (!url) return;
  await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: [{ updateCells: {
    rows: [{ values: [{ userEnteredValue: { stringValue: url }, userEnteredFormat: { textFormat: { foregroundColor: BLUE, underline: true } }, textFormatRuns: [{ startIndex: 0, format: { link: { uri: url }, foregroundColor: BLUE, underline: true } }] }] }],
    fields: "userEnteredValue,userEnteredFormat.textFormat,textFormatRuns",
    range: { sheetId: gid, startRowIndex: row1 - 1, endRowIndex: row1, startColumnIndex: c + schema.linkCol0, endColumnIndex: c + schema.linkCol0 + 1 },
  } }] } });
}

// Ghi/ghép 1 bản ghi vào TAB của nhân viên. Bố cục NGANG: mỗi tháng = 1 khối cột,
//   banner ở dòng 1, header dòng 2, dữ liệu từ dòng 3. Tháng mới thêm về bên PHẢI. Trả { rowNum, col, action }.
export async function upsert(sheets, sheetId, tab, gid, schema, rec, evidenceUrl) {
  const STRIDE = strideOf(schema);
  const monthLabel = `Tháng ${rec.month}`;
  // Dòng banner (1): tìm khối của tháng này + chỉ số khối lớn nhất (để biết vị trí khối mới).
  const banner = (await vGet(sheets, { spreadsheetId: sheetId, range: `${tab}!1:1` })).data.values?.[0] ?? [];
  let c = null, maxIdx = -1;
  for (let k = 0; k * STRIDE < banner.length || k === 0; k++) {
    const col0 = k * STRIDE;
    if (col0 >= banner.length && k > 0) break;
    const v = String(banner[col0] ?? "").trim();
    if (/^Tháng\s+\d+/.test(v)) { if (k > maxIdx) maxIdx = k; if (v === monthLabel) c = col0; }
  }

  // A) Chưa có khối tháng → tạo khối mới ở vị trí (maxIdx+1) về bên phải.
  if (c == null) {
    c = (maxIdx + 1) * STRIDE;
    // Khối chiếm cột c..c+ncol-1 → grid phải có ít nhất c+ncol cột trước khi ghi banner.
    await ensureCols(sheets, sheetId, gid, c + schema.ncol);
    await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}1`, valueInputOption: "RAW", requestBody: { values: [[monthLabel]] } });
    await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}2:${COL(c + schema.flagCol0)}2`, valueInputOption: "RAW", requestBody: { values: [schema.headers] } });
    await writeDataRow(sheets, sheetId, tab, schema, c, 3, rec);
    await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: [
      { mergeCells: { range: { sheetId: gid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: c, endColumnIndex: c + schema.ncol }, mergeType: "MERGE_ALL" } },
      ...repeatCellReq(gid, 0, 1, c, c + schema.ncol, BANNER_FMT, false),
      ...repeatCellReq(gid, 1, 2, c, c + schema.ncol, HEADER_FMT, true),
      ...dataRowFormatReqs(schema, gid, c, 2),
    ] } });
    await setEvidenceLink(sheets, sheetId, schema, gid, c, 3, evidenceUrl);
    return { rowNum: 3, col: c, action: "new-month" };
  }

  // Đọc cột Ngày của khối (từ dòng 3) → tìm ngày, dòng dữ liệu cuối (dừng ở "Tổng tiền"/ô trống).
  const dateCol = COL(c);
  const colVals = ((await vGet(sheets, { spreadsheetId: sheetId, range: `${tab}!${dateCol}3:${dateCol}` })).data.values ?? []).map((r) => String(r[0] ?? "").trim());
  let foundIdx = -1, lastDataIdx = -1;
  for (let i = 0; i < colVals.length; i++) {
    const v = colVals[i];
    if (v === "" || isFooter(v)) break;
    if (v === rec.date) foundIdx = i;
    lastDataIdx = i;
  }

  // B) Ngày đã có → cập nhật dòng đó (gộp giờ vào/ra, công thức, note, cờ, link).
  if (foundIdx >= 0) {
    if (rec.type === "absent") return { rowNum: 3 + foundIdx, col: c, action: "exists" }; // đã có dòng → không ghi đè NGHỈ
    const r = 3 + foundIdx;
    // Đọc Vào..Chi-tiết để vừa gộp giờ vừa CỘNG THÊM lần chấm này vào "Chi tiết chấm" (không mất lần giữa).
    const bc = (await vGet(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + 1)}${r}:${COL(c + schema.detailCol0)}${r}` })).data.values?.[0] ?? [];
    let curIn = bc[0] ?? "", curOut = bc[1] ?? "";
    const curDetail = bc[schema.detailCol0 - 1] ?? "";   // range bắt đầu ở c+1 nên lệch 1
    if (rec.type === "checkin") curIn = earlier(curIn, rec.time); else curOut = later(curOut, rec.time);
    await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + 1)}${r}:${COL(c + 2)}${r}`, valueInputOption: "USER_ENTERED", requestBody: { values: [[curIn, curOut]] } });
    await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + 3)}${r}:${COL(c + 2 + schema.nComputed)}${r}`, valueInputOption: "USER_ENTERED", requestBody: { values: [computedFormulas(schema, c, r)] } });
    await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + schema.detailCol0)}${r}`, valueInputOption: "RAW", requestBody: { values: [[addDetail(curDetail, rec.type, rec.time)]] } });
    await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + schema.noteCol0)}${r}`, valueInputOption: "RAW", requestBody: { values: [[noteFor(curIn !== "", curOut !== "")]] } });
    if (rec.type === "checkout") await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + schema.flagCol0)}${r}`, valueInputOption: "RAW", requestBody: { values: [[lateFlag(rec, rec.postMs)]] } });
    await setEvidenceLink(sheets, sheetId, schema, gid, c, r, evidenceUrl);
    return { rowNum: r, col: c, action: "update" };
  }

  // C) Ngày mới → ghi vào dòng ngay dưới dữ liệu cuối (đè lên dòng "Tổng tiền" cũ nếu có; totals chạy sau sẽ thêm lại).
  const r = 3 + (lastDataIdx + 1);
  await writeDataRow(sheets, sheetId, tab, schema, c, r, rec);
  await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: dataRowFormatReqs(schema, gid, c, r - 1) } });
  await setEvidenceLink(sheets, sheetId, schema, gid, c, r, evidenceUrl);
  return { rowNum: r, col: c, action: "append-month" };
}

// ── Drive: lưu ảnh vào <imageFolder>/<ngày>/ (idempotent theo tên file). ──────
function cleanName(s) { return String(s).replace(/[\\/]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "Khong ten"; }
// raw=true: giữ nguyên dấu "/" (vd folder ngày "01/06/2026"); mặc định đổi "/"→"-" cho an toàn.
async function ensureFolder(drive, parentId, name, raw = false) {
  const clean = raw ? (String(name).replace(/\s+/g, " ").trim().slice(0, 120) || "Khong ten") : cleanName(name);
  const escaped = clean.replace(/'/g, "\\'");
  const res = await dList(drive, { q: `'${parentId}' in parents and name = '${escaped}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, fields: "files(id)", pageSize: 1 });
  if (res.data.files?.length) return res.data.files[0].id;
  const c = await dCreate(drive, { requestBody: { name: clean, mimeType: "application/vnd.google-apps.folder", parents: [parentId] }, fields: "id" });
  return c.data.id;
}
// Folder ngày trong cây MỚI: <folder người>/<MM-YYYY>/<DD/MM/YYYY>/ . date = "DD/MM/YYYY".
//   Folder tháng dùng "06-2026" (gạch); folder ngày dùng tên đầy đủ "01/06/2026" (giữ dấu /) cho dễ theo dõi.
async function dayFolderId(drive, memberFolderId, date) {
  const [dd, mm, yyyy] = String(date).split("/");
  const monthFolder = await ensureFolder(drive, memberFolderId, `${mm}-${yyyy}`); // 06-2026
  return ensureFolder(drive, monthFolder, `${dd}/${mm}/${yyyy}`, true); // 01/06/2026
}
// Ảnh tạm luôn dưới ROOT bộ máy (không theo cwd) — job launchd và phiên MCP chạy từ thư mục khác nhau.
export const duongAnhTam = (name) => path.join(ROOT, "tmp", "chamcong", name);
// Tải ảnh Discord bằng fetch (trước: tiến trình con `lib/discord.mjs download` — cùng việc, cùng lỗi khi HTTP hỏng).
async function taiAnh(url, local) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Tải attachment thất bại: HTTP ${res.status}`);
  mkdirSync(path.dirname(local), { recursive: true });
  await writeFileP(local, Buffer.from(await res.arrayBuffer()));
}
export async function uploadEvidence(drive, memberFolderId, date, msgId, attachments) {
  if (!memberFolderId || !attachments?.length) return "";
  const dateFolder = await dayFolderId(drive, memberFolderId, date);
  const have = new Set(((await dList(drive, { q: `'${dateFolder}' in parents and trashed = false`, fields: "files(name)", pageSize: 1000 })).data.files ?? []).map((f) => f.name));
  for (const [i, a] of attachments.entries()) {
    const ext = (path.extname(a.filename || "") || ".jpg").toLowerCase();
    const name = a.name ?? `${msgId}-${i}${ext}`; // a.name: ảnh ghép từ tin khác (giữ id tin nguồn để idempotent)
    if (have.has(name)) continue;
    const local = duongAnhTam(name);
    await taiAnh(a.url, local);
    await dCreate(drive, { requestBody: { name, parents: [dateFolder] }, media: { mimeType: MIME_BY_EXT[ext] ?? "application/octet-stream", body: createReadStream(local) }, fields: "id" });
  }
  return `https://drive.google.com/drive/folders/${dateFolder}`;
}

// Upload ảnh LOCAL (đã tải sẵn) vào <imageFolder>/<ngày>/ — dùng cho backfill. Idempotent theo tên.
async function uploadLocal(drive, memberFolderId, date, msgId, localPaths) {
  if (!memberFolderId || !localPaths?.length) return "";
  const dateFolder = await dayFolderId(drive, memberFolderId, date);
  const have = new Set(((await dList(drive, { q: `'${dateFolder}' in parents and trashed = false`, fields: "files(name)", pageSize: 1000 })).data.files ?? []).map((f) => f.name));
  for (const [i, lp] of localPaths.entries()) {
    const ext = (path.extname(lp) || ".jpg").toLowerCase();
    const name = `${msgId}-${i}${ext}`;
    if (have.has(name)) continue;
    await dCreate(drive, { requestBody: { name, parents: [dateFolder] }, media: { mimeType: MIME_BY_EXT[ext] ?? "application/octet-stream", body: createReadStream(lp) }, fields: "id" });
  }
  return `https://drive.google.com/drive/folders/${dateFolder}`;
}

// Ghi hàng loạt từ file JSON [{member,msgId,date,type,time,imagePaths:[...]}] — cho backfill bằng ảnh.
async function applyBatch(jsonFile) {
  const cfg = loadConfig();
  RATE = cfg.rate ?? RATE;
  const byName = new Map((cfg.members ?? []).map((m) => [m.name, m]));
  const recs = JSON.parse(readFileSync(jsonFile, "utf8"));
  const sheets = getSheets();
  const drive = getDrive();
  const gidCache = new Map();
  const evCache = new Map(); // msgId|date → folderLink (upload ảnh 1 lần)
  let written = 0; const errors = [];
  for (const r of recs) {
    const member = byName.get(r.member);
    const sheetId = member && cfg.roots?.[member.type]?.sheetId;
    if (!member || !sheetId || !member.tab) { errors.push({ ...r, err: "không có sheet/tab" }); continue; }
    try {
      const gkey = `${sheetId}|${member.tab}`;
      let gid = gidCache.get(gkey);
      if (gid == null) { gid = await getGid(sheets, sheetId, member.tab); gidCache.set(gkey, gid); }
      const evKey = `${r.msgId}|${r.date}`;
      let ev = evCache.get(evKey);
      if (ev === undefined) { ev = await uploadLocal(drive, member.imageFolderId, r.date, r.msgId, r.imagePaths ?? []); evCache.set(evKey, ev); }
      await upsert(sheets, sheetId, member.tab, gid, schemaFor(member.type), { date: r.date, type: r.type, time: r.time, month: Number(r.date.slice(3, 5)), year: Number(r.date.slice(6)), postMs: msgMs(r.msgId) }, ev);
      written++;
    } catch (e) { errors.push({ ...r, err: e?.message ?? String(e) }); }
  }
  out({ ok: true, total: recs.length, written, errors });
}

// ── prep: lấy tin MỚI (sau con trỏ) + tải ảnh → manifest cho agent đọc vision ─
async function prep() {
  const cfg = loadConfig();
  const stateId = cfg.stateSheetId;
  const sheets = getSheets();
  const byId = new Map((cfg.members ?? []).filter((m) => m.userId && m.tab).map((m) => [m.userId, m]));
  const cursor = stateId ? await getCursor(sheets, stateId) : null;
  const { messages } = readChannel(cursor || "none"); // có con trỏ → chỉ tin mới; chưa có → 7 ngày gần nhất
  const dir = path.join("tmp", "img-new");
  mkdirSync(dir, { recursive: true });
  const list = [];
  for (const m of messages) {
    const member = byId.get(m.authorId);
    if (!member) continue;
    const imagePaths = [];
    for (const [i, a] of (m.attachments ?? []).entries()) {
      const ext = (path.extname(a.filename || "") || ".jpg").toLowerCase();
      const local = path.join(dir, `${m.id}-${i}${ext}`);
      try { const r = await fetch(a.url); if (r.ok) { await writeFileP(local, Buffer.from(await r.arrayBuffer())); imagePaths.push(local); } } catch { }
    }
    if (!imagePaths.length) continue;
    list.push({ member: member.name, type: member.type, msgId: m.id, timestamp: m.timestamp, content: m.content || "", imagePaths, textRecords: parseRecords(m.content, m.timestamp) });
  }
  const lastMsgId = messages.length ? messages[messages.length - 1].id : (cursor || null);
  const file = path.join("tmp", "prep-new.json");
  writeFileSync(file, JSON.stringify({ lastMsgId, messages: list }, null, 1));
  out({ ok: true, newMessages: list.length, lastMsgId, file });
}

// ── prep-images: gom tin của riêng người imageOnly (Như/Bình/Linh) trong N ngày,
//    BỎ QUA con trỏ (routine đêm node-thuần đã chạy qua). Dùng cho backfill cuối tuần bằng vision.
async function prepImages(args) {
  const cfg = loadConfig();
  const byId = new Map((cfg.members ?? []).filter((m) => m.userId && m.tab && m.imageOnly).map((m) => [m.userId, m]));
  if (!byId.size) fail("members.json chưa gắn imageOnly:true cho ai");
  let sinceMs = Date.now() - 8 * 86400000; // mặc định 8 ngày gần nhất
  for (const a of args) {
    if (a.startsWith("--days=")) sinceMs = Date.now() - Number(a.slice(7)) * 86400000;
    else if (a.startsWith("--since=")) { const [d, mo, y] = a.slice(8).split("/").map(Number); if (d && mo && y) sinceMs = Date.UTC(y, mo - 1, d, -7, 0); }
  }
  const { messages } = readChannel("all"); // lấy hết, không theo con trỏ
  const dir = path.join("tmp", "img-backfill");
  mkdirSync(dir, { recursive: true });
  const list = [];
  for (const m of messages) {
    const member = byId.get(m.authorId);
    if (!member) continue;
    if (new Date(m.timestamp).getTime() < sinceMs) continue;
    const imagePaths = [];
    for (const [i, a] of (m.attachments ?? []).entries()) {
      const ext = (path.extname(a.filename || "") || ".jpg").toLowerCase();
      const local = path.join(dir, `${m.id}-${i}${ext}`);
      try { const r = await fetch(a.url); if (r.ok) { await writeFileP(local, Buffer.from(await r.arrayBuffer())); imagePaths.push(local); } } catch { }
    }
    if (!imagePaths.length) continue;
    list.push({ member: member.name, type: member.type, msgId: m.id, timestamp: m.timestamp, content: m.content || "", imagePaths, textRecords: parseRecords(m.content, m.timestamp) });
  }
  const file = path.join("tmp", "backfill-prep.json");
  writeFileSync(file, JSON.stringify(list, null, 1));
  out({ ok: true, members: [...new Set(list.map((x) => x.member))], newMessages: list.length, file });
}

// Snowflake Discord cho thời điểm hiện tại (dùng đặt con trỏ = "bây giờ").
function nowSnowflake() { return String(BigInt(Date.now() - 1420070400000) << 22n); }

// ── fill-absent: T2–T6 (thứ 2..6) mà nhân sự KHÔNG chấm công → tự thêm 1 dòng NGHỈ (Note="Nghỉ")
//    để quản lý ghi lý do (ốm/xin nghỉ). T7 & CN KHÔNG tự thêm (đi làm cuối tuần = OT, chỉ ghi khi có chấm).
//    Quét từ 01/tháng đến NGÀY MỤC TIÊU (mặc định suy theo giờ chạy như report). Idempotent: bỏ ngày đã có dòng.
async function fillAbsent(args) {
  const cfg = loadConfig(); RATE = cfg.rate ?? RATE;
  const sheets = getSheets();
  const dateArg = args.find((a) => a.startsWith("--date="))?.slice(7);
  const forceToday = args.includes("--today");
  // Ngày mục tiêu: --date > --today > tự suy (>=20h hôm nay, ngược lại hôm qua).
  let D, M, Y;
  if (dateArg) { [D, M, Y] = dateArg.split("/").map(Number); }
  else { const now = new Date(); const d = new Date(now); if (!(forceToday || now.getHours() >= REPORT_CUTOFF_HOUR)) d.setDate(d.getDate() - 1); D = d.getDate(); M = d.getMonth() + 1; Y = d.getFullYear(); }
  // Các ngày T2–T6 từ 01/M đến D/M.
  const weekdays = [];
  for (let day = 1; day <= D; day++) {
    const dow = new Date(Date.UTC(Y, M - 1, day)).getUTCDay(); // 0=CN, 6=T7
    if (dow >= 1 && dow <= 5) weekdays.push(`${pad(day)}/${pad(M)}/${Y}`);
  }
  const res = [];
  for (const m of (cfg.members ?? [])) {
    const sheetId = cfg.roots?.[m.type]?.sheetId;
    if (!sheetId || !m.tab) continue;
    const schema = schemaFor(m.type), STRIDE = strideOf(schema);
    const gid = await getGid(sheets, sheetId, m.tab);
    // Ngày đã có trong khối tháng M.
    const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: m.tab, valueRenderOption: "FORMATTED_VALUE" })).data.values ?? [];
    const banner = grid[0] ?? [];
    const existing = new Set();
    for (let c = 0; c < banner.length; c += STRIDE) {
      const bm = String(banner[c] ?? "").trim().match(/^Tháng\s+(\d+)/);
      if (!bm || Number(bm[1]) !== M) continue;
      for (let ri = 2; ri < grid.length; ri++) { const v = String((grid[ri] || [])[c] ?? "").trim(); if (v === "" || isFooter(v)) break; existing.add(v); }
    }
    let added = 0;
    for (const dt of weekdays) {
      if (existing.has(dt)) continue;
      await upsert(sheets, sheetId, m.tab, gid, schema, { date: dt, type: "absent", time: "", month: M, year: Y, postMs: null }, "");
      existing.add(dt); added++;
    }
    res.push({ member: m.name, added });
  }
  out({ ok: true, target: `${pad(D)}/${pad(M)}/${Y}`, weekdays: weekdays.length, filled: res });
}

// ── setup-drive: dựng CẤU TRÚC MỚI (mỗi nhóm 1 Sheet chung + mỗi người 1 tab; ──
//    "Ảnh minh chứng/<Tên>/" sẵn sàng). Idempotent: tìm trước, thiếu mới tạo.
//    In ra block JSON để dán vào members.json (roots + members có tab/imageFolderId mới).
async function findFile(drive, parentId, name, mime) {
  const esc = String(name).replace(/'/g, "\\'");
  const r = await dList(drive, { q: `'${parentId}' in parents and name = '${esc}' and mimeType = '${mime}' and trashed = false`, fields: "files(id)", pageSize: 1 });
  return r.data.files?.[0]?.id ?? null;
}
const MIME_SHEET = "application/vnd.google-apps.spreadsheet";

async function setupDrive() {
  const cfg = loadConfig();
  const drive = getDrive();
  const sheets = getSheets();
  const groups = [
    { type: "intern",   folderId: cfg.driveRootIntern,   sheetName: "Chấm công Intern" },
    { type: "official", folderId: cfg.driveRootOfficial, sheetName: "Chấm công NV chính thức" },
  ];
  const roots = {}; const outMembers = [];
  for (const g of groups) {
    if (!g.folderId) fail(`members.json thiếu folder gốc cho nhóm ${g.type}`);
    // 1) Sheet chung của nhóm.
    let sheetId = await findFile(drive, g.folderId, g.sheetName, MIME_SHEET);
    if (!sheetId) sheetId = (await dCreate(drive, { requestBody: { name: g.sheetName, mimeType: MIME_SHEET, parents: [g.folderId] }, fields: "id" })).data.id;
    // 2) Folder "Ảnh minh chứng" của nhóm.
    const imageRootId = await ensureFolder(drive, g.folderId, "Ảnh minh chứng");
    // 3) Tab cho từng người (idempotent), rồi xoá tab mặc định nếu còn.
    const members = (cfg.members ?? []).filter((m) => m.type === g.type);
    const memberNames = new Set(members.map((m) => m.name));
    const meta = await ssGet(sheets, { spreadsheetId: sheetId });
    const have = new Set(meta.data.sheets.map((s) => s.properties.title));
    const addReqs = members.filter((m) => !have.has(m.name)).map((m) => ({ addSheet: { properties: { title: m.name } } }));
    if (addReqs.length) await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: addReqs } });
    const meta2 = await ssGet(sheets, { spreadsheetId: sheetId });
    const delReqs = meta2.data.sheets
      .filter((s) => !memberNames.has(s.properties.title) && /^(Sheet\d+|Trang tính\s*\d+)$/i.test(s.properties.title))
      .map((s) => ({ deleteSheet: { sheetId: s.properties.sheetId } }));
    // Không xoá hết: Sheets yêu cầu còn ≥1 tab.
    if (delReqs.length && delReqs.length < meta2.data.sheets.length) await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: delReqs } });
    // 4) Folder ảnh theo tên từng người.
    for (const m of members) {
      const fid = await ensureFolder(drive, imageRootId, m.name);
      outMembers.push({ userId: m.userId, name: m.name, type: m.type, ...(m.imageOnly ? { imageOnly: true } : {}), tab: m.name, imageFolderId: fid, legacy: { sheetId: m.sheetId, imageFolderId: m.imageFolderId } });
    }
    roots[g.type] = { folderId: g.folderId, sheetId, imageRootId };
  }
  out({ ok: true, roots, members: outMembers });
}

// ── sort: sắp xếp các dòng trong mỗi bảng tháng theo ngày tăng dần ───────────
function dkey(d) { const m = String(d).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? Number(m[3] + m[2] + m[1]) : 0; }

export async function sortSheet(sheets, sheetId, tab, gid, schema) {
  const STRIDE = strideOf(schema);
  const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: tab })).data.values ?? [];
  const banner = grid[0] ?? [];
  let blocks = 0, rowsSorted = 0;
  for (let c = 0; c < banner.length; c += STRIDE) {
    if (!/^Tháng\s+\d+/.test(String(banner[c] ?? "").trim())) continue;
    const data = [];
    for (let ri = 2; ri < grid.length; ri++) {
      const row = grid[ri] || [];
      const dcell = String(row[c] ?? "").trim();
      if (dcell === "" || isFooter(dcell)) break;
      data.push({ date: row[c] || "", inT: row[c + 1] || "", outT: row[c + 2] || "", detail: row[c + schema.detailCol0] || "", link: row[c + schema.linkCol0] || "", note: row[c + schema.noteCol0] || "", flag: row[c + schema.flagCol0] || "" });
    }
    if (data.length > 1) {
      const sorted = [...data].sort((a, b) => dkey(a.date) - dkey(b.date));
      if (sorted.some((d, k) => d !== data[k])) {
        const first1 = 3, last1 = first1 + sorted.length - 1;
        await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}${first1}:${COL(c)}${last1}`, valueInputOption: "RAW", requestBody: { values: sorted.map((d) => [d.date]) } });
        await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + 1)}${first1}:${COL(c + 2)}${last1}`, valueInputOption: "USER_ENTERED", requestBody: { values: sorted.map((d) => [d.inT, d.outT]) } });
        await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + 3)}${first1}:${COL(c + 2 + schema.nComputed)}${last1}`, valueInputOption: "USER_ENTERED", requestBody: { values: sorted.map((d, k) => computedFormulas(schema, c, first1 + k)) } });
        await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + schema.detailCol0)}${first1}:${COL(c + schema.detailCol0)}${last1}`, valueInputOption: "RAW", requestBody: { values: sorted.map((d) => [d.detail]) } });
        await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + schema.noteCol0)}${first1}:${COL(c + schema.noteCol0)}${last1}`, valueInputOption: "RAW", requestBody: { values: sorted.map((d) => [d.note]) } });
        await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + schema.flagCol0)}${first1}:${COL(c + schema.flagCol0)}${last1}`, valueInputOption: "RAW", requestBody: { values: sorted.map((d) => [d.flag]) } });
        const linkRows = sorted.map((d) => /^https?:\/\//.test(d.link)
          ? { values: [{ userEnteredValue: { stringValue: d.link }, userEnteredFormat: { textFormat: { foregroundColor: BLUE, underline: true } }, textFormatRuns: [{ startIndex: 0, format: { link: { uri: d.link }, foregroundColor: BLUE, underline: true } }] }] }
          : { values: [{ userEnteredValue: { stringValue: "" } }] });
        await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: [{ updateCells: { rows: linkRows, fields: "userEnteredValue,userEnteredFormat.textFormat,textFormatRuns", range: { sheetId: gid, startRowIndex: first1 - 1, endRowIndex: last1, startColumnIndex: c + schema.linkCol0, endColumnIndex: c + schema.linkCol0 + 1 } } }] } });
        rowsSorted += sorted.length;
      }
      blocks++;
    }
  }
  return { blocks, rowsSorted };
}

async function sortAll() {
  const cfg = loadConfig(); RATE = cfg.rate ?? RATE;
  const sheets = getSheets();
  const res = [];
  for (const m of (cfg.members ?? [])) {
    const sheetId = cfg.roots?.[m.type]?.sheetId;
    if (!sheetId || !m.tab) continue;
    const gid = await getGid(sheets, sheetId, m.tab);
    res.push({ member: m.name, ...(await sortSheet(sheets, sheetId, m.tab, gid, schemaFor(m.type))) });
  }
  out({ ok: true, sorted: res });
}

// ── totals + tổng hợp: cuối mỗi KHỐI tháng ghi (tại chỗ, không chèn dòng cả sheet):
//      • "Số ngày đi làm"  = COUNTA(cột Ngày)            — số ngày có chấm công
//      • "Số ngày đi muộn" = COUNTIF(Giờ vào > 9:00)     — đi làm muộn nếu check-in sau 9:00
//    (intern KHÔNG còn "Tổng tiền" từ 2026-07-18 — đã bỏ mọi cột tiền khỏi sheet intern.)
//    Footer luôn được ghi lại từ dưới dòng dữ liệu cuối → tự đè footer cũ.
export async function recomputeSummary(sheets, sheetId, tab, gid, schema) {
  const STRIDE = strideOf(schema);
  const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: tab })).data.values ?? [];
  const banner = grid[0] ?? [];
  let blocks = 0, footers = 0;
  for (let c = 0; c < banner.length; c += STRIDE) {
    if (!/^Tháng\s+\d+/.test(String(banner[c] ?? "").trim())) continue;
    blocks++;
    let lastDataIdx = -1;
    for (let ri = 2; ri < grid.length; ri++) {
      const v = String((grid[ri] || [])[c] ?? "").trim();
      if (v === "" || isFooter(v)) break;
      lastDataIdx = ri;
    }
    if (lastDataIdx < 2) continue; // khối chưa có dữ liệu
    const first1 = 3, last1 = lastDataIdx + 1;
    const dateCol = COL(c), inCol = COL(c + 1), outCol = COL(c + 2), endCol = COL(c + schema.flagCol0);
    const reqs = [];
    let row = last1 + 1;
    // Ghi NGUYÊN dòng (đủ ncol ô, chèn "" để xóa giá trị cũ khi footer dịch chỗ sau append).
    const fullRow = (set) => { const a = Array(schema.ncol).fill(""); for (const [i, v] of Object.entries(set)) a[i] = v; return a; };
    const putRow = (vals) => vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${dateCol}${row}:${endCol}${row}`, valueInputOption: "USER_ENTERED", requestBody: { values: [vals] } });
    // cả 2 loại (nhãn ở cột Ngày, số ở cột Giờ vào):
    //   Số ngày đi làm = số ngày CÓ giờ vào (loại dòng NGHỈ) · Số ngày đi muộn = vào > 9:00 · Số ngày nghỉ = không vào & không ra.
    await putRow(fullRow({ 0: SUMMARY_WORKED, 1: `=COUNTA(${inCol}${first1}:${inCol}${last1})` }));
    reqs.push(...repeatCellReq(gid, row - 1, row, c, c + schema.ncol, TOTAL_FMT, true), nfReq(gid, row - 1, c + 1, c + 2, "NUMBER", "0"));
    row++;
    await putRow(fullRow({ 0: SUMMARY_LATE, 1: `=COUNTIF(${inCol}${first1}:${inCol}${last1},">"&TIME(9,0,0))` }));
    reqs.push(...repeatCellReq(gid, row - 1, row, c, c + schema.ncol, TOTAL_FMT, true), nfReq(gid, row - 1, c + 1, c + 2, "NUMBER", "0"));
    row++;
    await putRow(fullRow({ 0: SUMMARY_OFF, 1: `=COUNTIFS(${inCol}${first1}:${inCol}${last1},"",${outCol}${first1}:${outCol}${last1},"")` }));
    reqs.push(...repeatCellReq(gid, row - 1, row, c, c + schema.ncol, TOTAL_FMT, true), nfReq(gid, row - 1, c + 1, c + 2, "NUMBER", "0"));
    await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: reqs } });
    footers++;
  }
  return { blocks, footers };
}

async function totalsAll() {
  const cfg = loadConfig(); RATE = cfg.rate ?? RATE;
  const sheets = getSheets();
  const res = [];
  for (const m of (cfg.members ?? [])) {
    const sheetId = cfg.roots?.[m.type]?.sheetId;
    if (!sheetId || !m.tab) continue;
    const gid = await getGid(sheets, sheetId, m.tab);
    res.push({ member: m.name, ...(await recomputeSummary(sheets, sheetId, m.tab, gid, schemaFor(m.type))) });
  }
  out({ ok: true, summary: res });
}

// ── Discord ──────────────────────────────────────────────────────────────────
function discord(cmd, ...args) {
  const CHANNEL_ID = process.env.ATTENDANCE_CHANNEL_ID; // đọc lúc gọi, không đóng băng lúc import
  if (!CHANNEL_ID) fail("Thiếu ATTENDANCE_CHANNEL_ID");
  return execFileSync("node", [path.join(ROOT, "lib", "discord.mjs"), cmd, ...args], { env: { ...process.env, CHANNEL_ID }, encoding: "utf8", maxBuffer: 1024 * 1024 * 64 });
}
function readChannel(afterId = "none") { return JSON.parse(discord("fetch-new", afterId)); }
// MỘT tin theo id (qua bộ lọc fetch-new): tin gốc của trả lời "bù" nằm ngoài lô 7 ngày. 404 / bị lọc → null; lỗi khác → ném.
function readOne(id) { return JSON.parse(discord("get", String(id))).message ?? null; }
function react(id, emoji) { try { discord("react", id, emoji); } catch { /* không chặn ghi sổ */ } }
function unreact(id, emoji) { try { discord("unreact", id, emoji); } catch { /* */ } }
function reply(id, text) { try { discord("reply", id, text); } catch { /* */ } }
// Rep + LẤY id tin rep (để lưu, xoá tự động khi lỗi đã sửa). null nếu không lấy được.
function replyGetId(id, text) { try { return JSON.parse(discord("reply", id, text))?.id ?? null; } catch { return null; } }
function deleteMsg(id) { try { discord("delete", String(id)); return true; } catch { return false; } }

// ── state ────────────────────────────────────────────────────────────────────
const getCursor = async (s, id) => (await vGet(s, { spreadsheetId: id, range: `${TAB}!A1:B2` })).data.values?.[0]?.[1] ?? null;
const setCursor = (s, id, last) => vUpdate(s, { spreadsheetId: id, range: `${TAB}!A1:B2`, valueInputOption: "RAW", requestBody: { values: [["lastProcessedMessageId", String(last)], ["lastRunAt", new Date().toISOString()]] } });
export const getProcessed = async (s, id) => new Set(((await vGet(s, { spreadsheetId: id, range: `${TAB}!D2:D` })).data.values ?? []).map((x) => x[0]).filter(Boolean));
export async function markProcessed(s, id, ids) { const l = ids.filter(Boolean); if (l.length) await vAppend(s, { spreadsheetId: id, range: `${TAB}!D:D`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: l.map((x) => [String(x)]) } }); }

// ── state _rep: theo dõi tin NHẮC đã đăng (key → repMsgId) để tự XOÁ khi lỗi đã sửa ──
const REP_TAB = "_rep";
export async function loadReps(sheets, stateId) {
  try {
    const vals = (await vGet(sheets, { spreadsheetId: stateId, range: `${REP_TAB}!A2:E` })).data.values ?? [];
    const m = new Map();
    for (const r of vals) { const key = String(r[0] ?? ""); if (key) m.set(key, { repMsgId: String(r[1] ?? ""), type: String(r[2] ?? ""), date: String(r[3] ?? ""), name: String(r[4] ?? "") }); }
    return m;
  } catch { return new Map(); }   // tab chưa tồn tại
}
async function saveReps(sheets, stateId, reps) {
  const meta = await ssGet(sheets, { spreadsheetId: stateId });
  if (!meta.data.sheets.some((s) => s.properties.title === REP_TAB)) await bUpdate(sheets, { spreadsheetId: stateId, requestBody: { requests: [{ addSheet: { properties: { title: REP_TAB } } }] } });
  await retry(() => sheets.spreadsheets.values.clear({ spreadsheetId: stateId, range: `${REP_TAB}!A:E` }));
  const rows = [["key", "repMsgId", "type", "date", "name"]];
  for (const [key, v] of reps) rows.push([key, v.repMsgId, v.type, v.date, v.name]);
  await vUpdate(sheets, { spreadsheetId: stateId, range: `${REP_TAB}!A1`, valueInputOption: "RAW", requestBody: { values: rows } });
}
// Thêm MỘT dòng _rep (đường từng tin của phiên Admin, giữ khoá ghi chung). loadReps: trùng khoá thì dòng SAU thắng;
// lượt 00:30 `nhac` đọc vào rồi saveReps ghi lại gọn cả tab — cùng khuôn key · repMsgId · type · date · name.
export async function appendRep(sheets, stateId, row) {
  await vAppend(sheets, { spreadsheetId: stateId, range: `${REP_TAB}!A:E`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: [row.map((x) => String(x ?? ""))] } });
}
// Đọc trạng thái vào/ra/note các NGÀY cần xét của 1 người (từ sổ) → Map<date,{inT,outT,note}>.
export async function readMemberDays(sheets, cfg, member, dates) {
  const sheetId = cfg.roots?.[member.type]?.sheetId;
  if (!sheetId) return new Map();
  const schema = schemaFor(member.type), STRIDE = strideOf(schema);
  const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: member.tab, valueRenderOption: "FORMATTED_VALUE" })).data.values ?? [];
  const banner = grid[0] ?? [];
  const map = new Map();
  for (let c = 0; c < banner.length; c += STRIDE) {
    if (!/^Tháng\s+\d+/.test(String(banner[c] ?? "").trim())) continue;
    for (let ri = 2; ri < grid.length; ri++) {
      const row = grid[ri] || [];
      const v = String(row[c] ?? "").trim();
      if (v === "" || isFooter(v)) break;
      // link + vị trí (c, row1) để ganLinkNgay dùng lại đúng bộ đọc này — nhac chỉ đọc inT/outT/note.
      if (dates.includes(v)) map.set(v, { inT: String(row[c + 1] ?? "").trim(), outT: String(row[c + 2] ?? "").trim(), note: String(row[c + schema.noteCol0] ?? "").trim(),
        link: String(row[c + schema.linkCol0] ?? "").trim(), c, row1: ri + 1 });
    }
  }
  return map;
}
// "Ngày đó đã có dòng" theo luật IMG của `nhac` (bước B): có giờ vào HOẶC giờ ra.
const coDong = (d) => Boolean(d && (d.inT !== "" || d.outT !== ""));
export async function ngayDaCo(sheets, cfg, member, date) { return coDong((await readMemberDays(sheets, cfg, member, [date])).get(date)); }
// Ảnh gửi SAU khi ngày đã có dòng (đường từng tin): ô Link minh chứng = link folder NGÀY như upsert ghi.
// Trống → điền (setEvidenceLink, như upsert). Đã đúng link đó → thôi. Link khác → GIỮ NGUYÊN (không ghi đè; bộ máy
// không có định dạng nhiều link — mỗi ngày một folder). Trả: "dien" | "da-co" | "giu-link-cu" | "khong-co-dong".
export async function ganLinkNgay(sheets, cfg, member, date, url) {
  const d = (await readMemberDays(sheets, cfg, member, [date])).get(date);
  if (!coDong(d)) return "khong-co-dong";
  if (d.link === url) return "da-co";
  if (d.link) return "giu-link-cu";
  const sheetId = cfg.roots[member.type].sheetId;
  await setEvidenceLink(sheets, sheetId, schemaFor(member.type), await getGid(sheets, sheetId, member.tab), d.c, d.row1, url);
  return "dien";
}

function parseFlags(args) {
  const f = { quiet: false, noState: false, month: null, year: null, only: null, allHistory: false };
  for (const a of args) {
    if (a === "--quiet") f.quiet = true;
    else if (a === "--no-state") f.noState = true;
    // --all-history: đọc TOÀN BỘ lịch sử kênh thay vì 7 ngày gần nhất. Tách riêng khỏi
    // --no-state có chủ đích: --no-state còn dùng để chạy thử, mà chạy thử thì không nên
    // kéo về hàng nghìn tin. Backfill tháng cũ thì BẮT BUỘC có cờ này.
    else if (a === "--all-history") f.allHistory = true;
    else if (a.startsWith("--month=")) f.month = Number(a.slice(8));
    else if (a.startsWith("--year=")) f.year = Number(a.slice(7));
    // --only=<userId,userId>: CHỈ xử lý tin của những người này. Sinh ra cho backfill
    // (2026-09-03): thêm người vào members.json muộn thì phải quét lại tháng cũ bằng
    // --no-state, mà quét lại là ghi đè tháng đó cho MỌI người — kể cả ô ai đó đã sửa tay
    // trên Sheet. Có --only thì backfill chạm đúng người cần, không đụng sổ người khác.
    // Set rỗng (--only= hoặc toàn dấu phẩy) coi như KHÔNG lọc — xem chỗ dùng.
    else if (a.startsWith("--only=")) {
      const ids = a.slice(7).split(",").map((s) => s.trim()).filter(Boolean);
      f.only = ids.length ? new Set(ids) : null;
    }
  }
  return f;
}

// Từ khoá in/out — khớp bộ lọc fetch-new (lib/discord.mjs) và lệnh `nhac`.
const TU_IN_OUT = /check\s*[-_ ]*(in|out)|\b(in|out)\b/i;

// Gom ảnh theo (người, NGÀY VN gửi) từ MỌI tin có ảnh → tin chỉ-chữ mượn ảnh gửi RỜI cùng người+ngày.
// Tên `<msgId nguồn>-<i><ext>` giữ id tin nguồn → upload idempotent.
export function gomAnh(messages) {
  const imgByKey = new Map();
  for (const m of messages) {
    if (!m.attachments?.length) continue;
    const k = `${m.authorId}|${vnDateStr(m.timestamp)}`;
    const arr = imgByKey.get(k) ?? [];
    m.attachments.forEach((a, i) => { const ext = (path.extname(a.filename || "") || ".jpg").toLowerCase(); arr.push({ url: a.url, filename: a.filename, name: `${m.id}-${i}${ext}` }); });
    imgByKey.set(k, arr);
  }
  return imgByKey;
}

// ── Quyết định cho MỘT tin (thuần: không I/O, không sửa đầu vào) — `run` 00:30 và phiên Admin từng tin cùng gọi.
// m = tin đã qua bộ lọc fetch-new ({ id, authorId, content, timestamp, attachments }). flags: { only, month, year } của run.
// Trả MỘT trong:
//   { ket_qua: "da_xu_ly" }
//   { ket_qua: "im", kieu: "khong-phai-nhan-su"|"ngoai-only"|"thieu-so"|"khac-thang"|"chi-anh", ly_do, danhDau? }
//       danhDau = true (chỉ "chi-anh"): lượt quét vẫn đánh dấu đã xử lý, không react.
//   { ket_qua: "nhac", kieu: "cham-ho"|"ngay-sai"|"syntax"|"img", loaiRep, ly_do, member, ... } — ⚠️ + đã xử lý.
//       loaiRep = `type` lệnh `nhac` 00:30 ghi vào _rep cho tin này (chấm hộ báo chung là syntax; không có từ in/out mà có ảnh = img).
//   { ket_qua: "nhac", kieu: "bu-xa", ngay, ngayTin, buLui, … } — mọi dòng ghi được đều bù xa chưa xác nhận: KHÔNG ghi.
//   { ket_qua: "ghi", recs (đã kèm postMs), member, sheetId, schema, nhacKem?: "ngay-sai"|"bu-xa" }
//       nhacKem: tin còn dòng KHÔNG ghi — "ngay-sai" (ngày tương lai) hoặc "bu-xa" (bù > NGUONG_BU_LUI ngày chưa xác nhận,
//       giữ lại) → lượt quét thả thêm ⚠️; lệnh `nhac` 00:30 nhắc.
//   { ket_qua: "xac_nhan_bu", goc, member } — tin trả lời "bù" xác nhận tin `goc`: nơi gọi ghi tin gốc (với xacNhan).
// xacNhan = xacNhanBu(lô tin) — tin gốc có trong đó coi như có chữ "bù".
export function quyetDinhTin(m, { cfg, byId, processed, flags = {}, xacNhan }) {
  if (processed.has(m.id)) return { ket_qua: "da_xu_ly" };
  const member = byId.get(m.authorId);
  // không phải nhân viên của ta → bỏ qua im lặng
  if (!member || (member.type !== "intern" && member.type !== "official")) return { ket_qua: "im", kieu: "khong-phai-nhan-su", ly_do: "người gửi không có trong danh sách chấm công" };
  // --only: bỏ qua IM LẶNG y như trên — không react, không đẩy vào `newly` (con trỏ state),
  // không tính vào `failed`. Người ngoài danh sách --only phải như thể lượt chạy này không
  // hề tồn tại, nếu không thì một lượt backfill hẹp lại đi đánh dấu đã-xử-lý cho tin của
  // người khác, và lượt chạy đêm sau đó sẽ bỏ sót họ.
  if (flags.only && !flags.only.has(m.authorId)) return { ket_qua: "im", kieu: "ngoai-only", ly_do: "ngoài --only" };
  const sheetId = cfg.roots?.[member.type]?.sheetId;
  if (!sheetId || !member.tab) return { ket_qua: "im", kieu: "thieu-so", ly_do: "members.json thiếu sheet/tab của người này" };
  // Trả lời "bù" thuần: xác nhận tin gốc bù xa; không khớp → im KHÔNG đánh dấu (như BASE: bộ lọc cũ bỏ hẳn tin này), để lượt
  // sau còn thử lại (gốc chưa đọc được) — không bao giờ thành lời nhắc.
  if (laTinXacNhanBu(m)) return xacNhan?.get(String(m.replyTo)) === String(m.id) ? { ket_qua: "xac_nhan_bu", goc: String(m.replyTo), member }
    : { ket_qua: "im", kieu: "tra-loi-bu", ly_do: "trả lời \"bù\" không khớp tin bù xa nào còn chờ của cùng người gửi" };

  // Chấm hộ nhiều người → KHÔNG ghi (ghi thì chỉ vào sổ người gửi, người kia âm thầm thiếu công).
  const hoNhieu = chamHoNhieuNguoi(m.content, cfg);
  if (hoNhieu) return { ket_qua: "nhac", kieu: "cham-ho", loaiRep: "syntax", ly_do: "chấm hộ nhiều người", dauHieu: hoNhieu, member };

  let recs = parseRecords(m.content, m.timestamp);
  recs = recs.filter((r) => dungThang(r, flags));
  // Bù xa chưa xác nhận → giữ lại (không ghi), hỏi trước.
  const buXa = daXacNhanBu(m, xacNhan) ? [] : recs.filter((r) => r.buLui > NGUONG_BU_LUI);
  if (buXa.length) recs = recs.filter((r) => r.buLui <= NGUONG_BU_LUI);

  // Ngày gõ ở TƯƠNG LAI so với lúc gửi tin: parseLine đã loại khỏi `recs` (không ghi sổ).
  // Lượt quét chỉ thả ⚠️; LỜI NHẮC do bước `nhac` lo để nhắc 1 lần và TỰ XOÁ khi người ta sửa
  // (dung sai 36h trước đây cho lọt ca gõ nhầm sang HÔM SAU — đúng ca 24→25/07/2026).
  const ngayTuongLai = dongNgayTuongLai(m.content, m.timestamp);

  if (!recs.length) {
    // Cả tin chỉ có dòng ngày tương lai → không ghi gì; `nhac` sẽ nói rõ sai ở đâu.
    if (ngayTuongLai.length) return { ket_qua: "nhac", kieu: "ngay-sai", loaiRep: "ngay-sai", ly_do: "ngày ở tương lai", ngay: ngayTuongLai[0].date, ngayTin: ngayTuongLai[0].ngayTin, member };
    if (buXa.length) return { ket_qua: "nhac", kieu: "bu-xa", loaiRep: "bu-xa", ly_do: "ngày lệch xa ngày gửi — chưa ghi, chờ xác nhận bù", ngay: buXa[0].date, ngayTin: vnDateStr(m.timestamp), buLui: buXa[0].buLui, member };
    // có thể là tin tháng khác (đã lọc hết) HOẶC sai cú pháp
    if (parseRecords(m.content, m.timestamp).length) return { ket_qua: "im", kieu: "khac-thang", ly_do: "bản ghi thuộc tháng khác (--month)" };
    // chỉ có ảnh, không có cú pháp text → để vision xử lý riêng, KHÔNG nhắc
    if (!m.content || !m.content.trim()) return { ket_qua: "im", kieu: "chi-anh", ly_do: "ảnh-only (cần đọc ảnh thủ công/vision)", danhDau: true, member };
    // Sai cú pháp. Chỉ thả ⚠️; lời nhắc do bước `nhac` lo (nhắc 1 lần + TỰ XOÁ khi đã sửa).
    const kieu = TU_IN_OUT.test(m.content || "") ? "syntax" : "img";
    return { ket_qua: "nhac", kieu, loaiRep: kieu, ly_do: "sai cú pháp", member };
  }
  // recs vừa tạo bởi parseRecords → gắn postMs ở đây không đụng đầu vào.
  for (const r of recs) r.postMs = msgMs(m.id);
  const nhacKem = ngayTuongLai.length ? "ngay-sai" : buXa.length ? "bu-xa" : null;
  return { ket_qua: "ghi", recs, member, sheetId, schema: schemaFor(member.type), ...(nhacKem && { nhacKem }) };
}

// --month[/--year]: bản ghi thuộc tháng đang chạy? (--year chỉ có nghĩa khi có --month.) Vòng chính và quét lại tin sửa cùng dùng.
const dungThang = (r, flags) => flags.month == null || (r.month === flags.month && (flags.year == null || r.year === flags.year));

// I/O của run / nhac — tách ra để test thay bằng đồ giả (run.test.mjs). Mặc định: hàm thật của module.
const ioThat = () => ({ loadConfig, getSheets, getDrive, getCursor, setCursor, readChannel, readOne, getProcessed, markProcessed, loadReps,
  saveReps, readMemberDays, react, unreact, deleteMsg, replyGetId, getGid, upsert, uploadEvidence, out });

export async function run(args, io = ioThat()) {
  const { loadConfig, getSheets, getDrive, getCursor, setCursor, readChannel, readOne, getProcessed, markProcessed, loadReps,
    react, unreact, getGid, upsert, uploadEvidence, out } = io;
  const flags = parseFlags(args);
  const cfg = loadConfig();
  RATE = cfg.rate ?? RATE;
  const stateId = cfg.stateSheetId;
  if (!flags.noState && !stateId) fail("members.json thiếu stateSheetId");
  const byId = new Map((cfg.members ?? []).filter((m) => m.userId).map((m) => [m.userId, m]));

  const sheets = getSheets();
  const drive = getDrive();
  // "none" KHÔNG có nghĩa là "đọc tất cả": discord.mjs hiểu nó là "không có con trỏ" rồi tự
  // giới hạn 7 NGÀY gần nhất. Chỉ chuỗi "all" mới bỏ trần đó. Thiếu phân biệt này thì backfill
  // một tháng cũ chạy XANH mà gần như không lấy được gì — đo thật 2026-09-03: backfill tháng 8
  // chỉ ra 2 ngày (27-28/08), đúng bằng cửa sổ 7 ngày tính từ hôm chạy, nhìn y như "người ta
  // không chấm công" chứ không giống lỗi.
  const after = flags.allHistory
    ? "all"
    : ((!flags.noState && (await getCursor(sheets, stateId))) || "none");
  const { messages } = readChannel(after);
  // Tin 7 ngày gần nhất: nguồn của bước quét lại tin đã sửa, và của tin trả lời "bù" (xác nhận bù xa) — đọc NGAY đây
  // (trước: sau vòng ghi) để vòng ghi biết tin nào đã được xác nhận. Vẫn đúng hai lần đọc kênh như cũ.
  let ganDay = [], loiGanDay = null;
  try { ganDay = readChannel("none").messages ?? []; } catch (e) { loiGanDay = e; }
  const processed = flags.noState ? new Set() : await getProcessed(sheets, stateId);
  const done = [];
  const tinTheoId = new Map([...ganDay, ...messages].map((m) => [String(m.id), m]));
  // Tin trả lời "bù" (xác nhận thuần) CHƯA xử lý → tìm tin gốc: trả lời thẳng; trả lời vào lời nhắc (đã xoá) → _rep; gốc
  // ngoài lô 7 ngày → đọc riêng theo id. Đọc kênh / đọc riêng hỏng → không xác nhận lượt này: tin trả lời để nguyên (không
  // ✅, không đánh dấu), lượt sau thử lại — không bao giờ tiêu mất một lời xác nhận (fix round 1, I1).
  if (!loiGanDay) {
    const cho = [...tinTheoId.values()].filter((m) => laTinXacNhanBu(m) && byId.has(m.authorId) && !processed.has(String(m.id)));
    let gocTheoRep = null;
    for (const m of cho) {
      let id = String(m.replyTo);
      if (!tinTheoId.has(id) && stateId) {
        // Đọc _rep hỏng → chỉ bỏ qua tin trả lời này (để nguyên, lượt sau thử lại), KHÔNG làm sập cả lượt 00:30.
        if (gocTheoRep === null) { try { gocTheoRep = noiQuaRep(await loadReps(sheets, stateId)); } catch (e) { gocTheoRep = false; done.push({ id: m.id, warn: "đọc _rep để tìm gốc của trả lời \"bù\" lỗi (để lượt sau): " + (e?.message ?? e) }); } }
        if (gocTheoRep === false) continue;
        id = gocTheoRep.get(id) ?? id;
      }
      if (!tinTheoId.has(id)) {
        try { const g = readOne(id); if (g) tinTheoId.set(String(g.id), g); }
        catch (e) { done.push({ id: m.id, warn: "đọc tin gốc của trả lời \"bù\" lỗi (để lượt sau): " + (e?.message ?? e) }); continue; }
      }
      if (id !== String(m.replyTo)) tinTheoId.set(String(m.id), { ...m, replyTo: id });
    }
  }
  const xacNhan = xacNhanBu([...tinTheoId.values()], { cfg, byId, flags });

  // Gom ảnh theo (người, NGÀY VN gửi) từ MỌI tin có ảnh → tin chỉ-chữ mượn ảnh gửi RỜI cùng người+ngày.
  const imgByKey = gomAnh(messages);
  const evCache = new Map(); // `${folderId}|${date}` → link (upload ảnh 1 lần/người/ngày)

  const gidCache = new Map();
  const newly = [];
  let written = 0, skippedMonth = 0, failed = 0;
  const daGhi = new Set(); // tin đã ghi trong lượt này (tin gốc + trả lời "bù" cùng lô: gốc đã ghi đủ, không ghi lại)

  // Ghi bản ghi của MỘT tin (quyết định "ghi"): upload ảnh 1 lần/ngày rồi upsert từng bản ghi.
  async function ghiTin(m, member, recs, memberSheetId) {
    const gkey = `${memberSheetId}|${member.tab}`;
    let gid = gidCache.get(gkey);
    if (gid == null) { gid = await getGid(sheets, memberSheetId, member.tab); gidCache.set(gkey, gid); }

    // upload ảnh 1 lần/ngày: ảnh của tin này HOẶC ảnh gửi RỜI cùng người+ngày (tách chữ/ảnh 2 tin).
    const evByDate = {};
    for (const d of [...new Set(recs.map((r) => r.date))]) {
      const cacheKey = `${member.imageFolderId}|${d}`;
      if (evCache.has(cacheKey)) { evByDate[d] = evCache.get(cacheKey); continue; }
      const atts = imgByKey.get(`${m.authorId}|${d}`) ?? m.attachments ?? [];
      try { evByDate[d] = await uploadEvidence(drive, member.imageFolderId, d, m.id, atts); }
      catch (e) { evByDate[d] = ""; done.push({ id: m.id, member: member.name, warn: "upload ảnh lỗi: " + (e?.message ?? e) }); }
      evCache.set(cacheKey, evByDate[d]);
    }
    for (const rec of recs) {
      const up = await upsert(sheets, memberSheetId, member.tab, gid, schemaFor(member.type), rec, evByDate[rec.date]);
      written++;
      done.push({ id: m.id, member: member.name, type: rec.type, date: rec.date, time: rec.time, row: up.rowNum, action: up.action });
    }
    daGhi.add(String(m.id));
  }

  for (const m of messages) {
    // Mọi phán quyết lấy từ quyetDinhTin (cùng hàm phiên Admin gọi cho từng tin); vòng này chỉ làm phần ghi.
    const qd = quyetDinhTin(m, { cfg, byId, processed, flags, xacNhan });
    if (qd.ket_qua === "da_xu_ly" || qd.ket_qua === "xac_nhan_bu") continue; // xac_nhan_bu: bước "Xác nhận bù" bên dưới lo
    if (qd.ket_qua === "im" && !qd.danhDau) { if (qd.kieu === "khac-thang") skippedMonth++; continue; } // tháng khác → bỏ qua, không nhắc
    const { member } = qd;
    if (qd.ket_qua === "im") { // chỉ ảnh → đánh dấu đã xử lý, im
      if (!flags.noState) newly.push(m.id);
      done.push({ id: m.id, member: member.name, skip: qd.ly_do });
      continue;
    }
    if (qd.ket_qua === "nhac") { // ⚠️; lời nhắc do bước `nhac` lo
      failed++;
      if (!flags.quiet) react(m.id, "⚠️");
      if (!flags.noState) newly.push(m.id);
      done.push(qd.kieu === "cham-ho" ? { id: m.id, member: member.name, skip: qd.ly_do, dauHieu: qd.dauHieu, content: m.content }
        : qd.kieu === "ngay-sai" || qd.kieu === "bu-xa" ? { id: m.id, member: member.name, skip: qd.ly_do, ngay: qd.ngay, ngayTin: qd.ngayTin, content: m.content }
        : { id: m.id, member: member.name, skip: qd.ly_do, content: m.content });
      continue;
    }
    // ghi — tin còn dòng không ghi (ngày tương lai / bù xa chưa xác nhận) mang cả ⚠️ lẫn ✅.
    if (qd.nhacKem && !flags.quiet) react(m.id, "⚠️");
    await ghiTin(m, member, qd.recs, qd.sheetId);
    if (!flags.quiet) react(m.id, "✅");
    if (!flags.noState) newly.push(m.id);
  }

  // ── Xác nhận bù (trả lời "bù"): ghi tin gốc như có chữ "bù" (gốc cùng lô đã ghi đủ thì thôi), RỒI MỚI ✅ + đánh dấu tin trả lời.
  // xacNhanBu chỉ ghép cặp khi gốc thật sự còn dòng bù xa ghi được (không chấm hộ, không bị --month/--only loại).
  for (const [gocId, tlId] of [...xacNhan].sort((a, b) => (BigInt(a[1]) < BigInt(b[1]) ? -1 : 1))) {
    if (processed.has(tlId)) continue; // đã xác nhận (và đã ghi) ở lượt trước
    const tl = tinTheoId.get(tlId), goc = tinTheoId.get(gocId), member = byId.get(tl.authorId);
    if (!daGhi.has(gocId)) {
      const qg = quyetDinhTin(goc, { cfg, byId, processed: new Set(), flags, xacNhan });
      if (qg.ket_qua !== "ghi") continue; // phòng xa — xacNhanBu đã loại
      await ghiTin(goc, member, qg.recs, qg.sheetId);
      if (!flags.quiet) { if (!qg.nhacKem) unreact(goc.id, "⚠️"); react(goc.id, "✅"); }
      if (!flags.noState && !processed.has(gocId) && !newly.includes(gocId)) newly.push(goc.id);
    }
    if (!flags.quiet) react(tl.id, "✅");
    if (!flags.noState) newly.push(tl.id);
    done.push({ id: tl.id, member: member.name, xacNhanBu: gocId });
  }

  // ── Quét lại TIN ĐÃ SỬA ────────────────────────────────────────────────────
  // Con trỏ chỉ đưa tin MỚI về, còn tin đã xử lý thì bị `processed` chặn ⇒ tin người dùng
  // SỬA LẠI sau khi bot quét sẽ KHÔNG BAO GIỜ vào sổ. Nguy hiểm hơn: bước `nhac` thấy tin
  // giờ parse được nên tự xoá lời nhắc ⇒ người dùng tưởng đã xong mà công vẫn thiếu.
  // `upsert` idempotent (vào giữ sớm nhất, ra giữ muộn nhất, chi tiết bỏ trùng) nên quét lại an toàn.
  let reSua = 0;
  const RESUA_NGAY = 7;                       // chỉ quét lại tin sửa trong N ngày gần nhất
  const resuaTu = Date.now() - RESUA_NGAY * 86400000;
  try {
    if (loiGanDay) throw loiGanDay;
    for (const m of ganDay) {
      if (!m.editedAt) continue;
      // CHẶN CỨNG theo thời gian: không tin vào mốc cắt của fetch-new. Thiếu chặn này thì một
      // tin cũ nhiều tháng bị sửa sẽ dựng lại cả khối tháng cũ trong sổ (đã xảy ra 2026-07-18).
      if (Date.parse(m.timestamp) < resuaTu) continue;
      const member = byId.get(m.authorId);
      if (!member || !member.tab) continue;
      // --only / --month / --year y như vòng chính: backfill hẹp từng ghi lại tin sửa của NGƯỜI KHÁC (2026-10-13).
      if (flags.only && !flags.only.has(m.authorId)) continue;
      const sid = cfg.roots?.[member.type]?.sheetId;
      if (!sid) continue;
      // chấm hộ nhiều người → không ghi (như nhánh chính); bù xa chưa xác nhận → vẫn giữ (sửa thêm "bù"/sửa ngày mới ghi).
      const sua = banGhiSuaLai(m, cfg, xacNhan);
      const recs = sua?.recs.filter((r) => dungThang(r, flags)) ?? [];
      if (!recs.length) continue;
      const gkey = `${sid}|${member.tab}`;
      let gid = gidCache.get(gkey);
      if (gid == null) { gid = await getGid(sheets, sid, member.tab); gidCache.set(gkey, gid); }
      for (const rec of recs) {
        rec.postMs = msgMs(m.id);
        const up = await upsert(sheets, sid, member.tab, gid, schemaFor(member.type), rec, "");
        if (up.action !== "exists") reSua++;
        done.push({ id: m.id, member: member.name, suaLai: true, date: rec.date, type: rec.type, time: rec.time, action: up.action });
      }
      // Đã ghi được sổ ⇒ dọn nốt dấu vết "chưa ghi": gỡ ⚠️ + thả ✅. Thiếu bước này thì người
      // dùng sửa đúng rồi mà tin vẫn đeo ⚠️ — tưởng còn sai (bot Sổ tiền cũng gỡ ⚠️ y vậy).
      // Còn dòng bù xa bị giữ → ⚠️ ở lại (lời nhắc 00:30 vẫn đúng).
      if (!flags.quiet) { if (!sua.conGiu) unreact(m.id, "⚠️"); react(m.id, "✅"); }
    }
  } catch (e) { done.push({ warn: "quét lại tin đã sửa lỗi: " + (e?.message ?? e) }); }

  if (!flags.noState) {
    await markProcessed(sheets, stateId, newly);
    if (messages.length) await setCursor(sheets, stateId, messages[messages.length - 1].id);
  }
  out({ ok: true, flags, scanned: messages.length, written, quetLaiTinDaSua: reSua, skippedOtherMonth: skippedMonth, failed, results: done });
}

// ── report: DM báo cáo chấm công CẢ CÔNG TY cho 1 ngày (đọc sổ từng người) ────
function sheetUrl(id) { return `https://docs.google.com/spreadsheets/d/${id}/edit`; }
function folderUrl(id) { return `https://drive.google.com/drive/folders/${id}`; }

// Trạng thái 1 người trong ngày (A=ngày, B=vào, C=ra trong cả 2 schema).
function statusOf(x) {
  if (x.err) return { cat: "err", text: "lỗi đọc sổ" };
  if (x.inT && x.outT) return { cat: "full", text: `vào ${x.inT}, ra ${x.outT}` };
  if (x.inT) return { cat: "partial", text: `vào ${x.inT} (chưa ra)` };
  if (x.outT) return { cat: "partial", text: `ra ${x.outT} (thiếu vào)` };
  return { cat: "none", text: "chưa chấm công" };
}

// Ngày VN (DD/MM/YYYY) của 1 timestamp ISO (UTC) — để lọc tin "hôm nay".
export function vnDateStr(ts) { const d = new Date(Date.parse(ts) + 7 * 3600000); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; }

async function report({ date = null, dry = false, to = null, channel = false, today = false } = {}) {
  const cfg = loadConfig();
  // --channel: đăng vào KÊNH nhóm. Ngược lại: DM cho --to=<uid[,uid]> (mặc định reportRecipients).
  const recipients = (to && to.length ? to : (cfg.reportRecipients ?? [])).map(String);
  if (!channel && !recipients.length) fail("members.json thiếu reportRecipients (hoặc --to=)");

  const now = new Date();
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  // NGÀY báo cáo: --date (chỉ định) > --today (ép hôm nay) > TỰ SUY theo giờ chạy.
  //   Tự suy: chạy >= 20h (lần 23:30) → HÔM NAY; chạy sáng/trưa (chạy bù sau khi lỡ 23:30) → HÔM QUA.
  //   ⇒ Lỡ 23:30 tối qua, sáng nay chạy bù vẫn báo đúng NGÀY HÔM QUA (không nhảy sang ngày mới rỗng).
  let target = date;
  if (!target) {
    const d = new Date(now);
    const reportToday = today || now.getHours() >= REPORT_CUTOFF_HOUR;
    if (!reportToday) d.setDate(d.getDate() - 1);
    target = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  // ── Phần A: đọc sổ TỪNG người, tìm dòng cột Ngày == ngày báo cáo (qua các khối tháng ngang).
  const sheets = getSheets();
  const rows = [];
  for (const m of (cfg.members ?? [])) {
    const sheetId = cfg.roots?.[m.type]?.sheetId;
    if (!sheetId || !m.tab) continue;
    let inT = "", outT = "", err = null;
    try {
      const schema = schemaFor(m.type), STRIDE = strideOf(schema);
      const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: m.tab, valueRenderOption: "FORMATTED_VALUE" })).data.values ?? [];
      const banner = grid[0] ?? [];
      outer: for (let c = 0; c < banner.length; c += STRIDE) {
        if (!/^Tháng\s+\d+/.test(String(banner[c] ?? "").trim())) continue;
        for (let ri = 2; ri < grid.length; ri++) {
          const row = grid[ri] || [];
          const v = String(row[c] ?? "").trim();
          if (v === "" || isFooter(v)) break;
          if (v === target) { inT = String(row[c + 1] ?? "").trim(); outT = String(row[c + 2] ?? "").trim(); break outer; }
        }
      }
    } catch (e) { err = e?.message ?? String(e); }
    const s = statusOf({ inT, outT, err });
    rows.push({ name: m.name, type: m.type, cat: s.cat, text: s.text });
  }

  // ── Phần B: quét KÊNH tìm người GỬI ẢNH (ngày báo cáo) nhưng vẫn CHƯA được ghi sổ (none) → nhắc gõ cú pháp.
  //    (Người đã ghi được sổ nhờ tin chữ gửi rời sẽ KHÔNG bị gắn cờ.)
  const catByName = new Map(rows.map((r) => [r.name, r.cat]));
  const imgErr = new Map(); // tên → số tin ảnh
  try {
    const byId = new Map((cfg.members ?? []).filter((m) => m.userId).map((m) => [m.userId, m]));
    const { messages } = readChannel("none");
    for (const msg of messages) {
      const mem = byId.get(msg.authorId);
      if (!mem || !msg.attachments?.length) continue;
      if (catByName.get(mem.name) !== "none") continue; // đã ghi được sổ → không nhắc
      if (vnDateStr(msg.timestamp) !== target) continue;
      if (parseRecords(msg.content, msg.timestamp).length) continue; // tin này có cú pháp → ok
      imgErr.set(mem.name, (imgErr.get(mem.name) ?? 0) + 1);
    }
  } catch (e) { /* không có token / lỗi fetch → bỏ qua phần B */ }

  const counts = { full: 0, partial: 0, none: 0, err: 0 };
  for (const x of rows) counts[x.cat]++;
  const tag = (x) => (x.type === "official" ? "chính thức" : "intern");

  const lines = [
    `📋 BÁO CÁO CHẤM CÔNG — ${target}  (lúc ${timeStr})`,
    "",
    `✅ Đủ vào + ra: ${counts.full} người`,
    `⚠️ Thiếu check-in/check-out: ${counts.partial} người`,
    `❌ Chưa chấm công: ${counts.none} người`,
  ];
  const partial = rows.filter((x) => x.cat === "partial");
  if (partial.length) { lines.push("", "⚠️ THIẾU CHECK-IN/CHECK-OUT:"); for (const x of partial) lines.push(`• ${x.name} (${tag(x)}): ${x.text}`); }
  const none = rows.filter((x) => x.cat === "none");
  if (none.length) { lines.push("", "❌ CHƯA CHẤM CÔNG:"); for (const x of none) lines.push(`• ${x.name} (${tag(x)})`); }
  if (imgErr.size) { lines.push("", "📷 GỬI ẢNH NHƯNG CHƯA GÕ CÚ PHÁP (bot không ghi được — vui lòng gõ kèm: ngày · checkin/checkout · giờ):"); for (const [name, n] of imgErr) lines.push(`• ${name} (${n} tin)`); }
  const errs = rows.filter((x) => x.cat === "err");
  if (errs.length) { lines.push("", "⁉️ LỖI ĐỌC SỔ:"); for (const x of errs) lines.push(`• ${x.name} (${tag(x)})`); }
  // Link SỔ để ai thiếu/lỗi tự vào xem & sửa dòng của mình (mở đúng tab tên mình).
  const iSid = cfg.roots?.intern?.sheetId, oSid = cfg.roots?.official?.sheetId;
  if (iSid || oSid) {
    lines.push("", "🔗 Mở sổ để kiểm tra / sửa (tab tên mình):");
    if (iSid) lines.push(`• Intern: ${sheetUrl(iSid)}`);
    if (oSid) lines.push(`• Nhân viên chính thức: ${sheetUrl(oSid)}`);
  }

  // Chia nhỏ < ~1850 ký tự (giới hạn tin Discord 2000).
  const chunks = [];
  let cur = "";
  for (const ln of lines) {
    if (cur && (cur + "\n" + ln).length > 1850) { chunks.push(cur); cur = ln; }
    else { cur = cur ? cur + "\n" + ln : ln; }
  }
  if (cur) chunks.push(cur);
  const tagged = chunks.length > 1 ? chunks.map((c, i) => `(${i + 1}/${chunks.length})\n${c}`) : chunks;

  if (dry) { out({ ok: true, dry: true, date: target, channel, recipients: channel ? "channel" : recipients, counts, imgErr: [...imgErr.keys()], parts: tagged.length, preview: tagged.join("\n────────\n") }); return; }

  if (channel) {
    for (const c of tagged) discord("send", c);
    out({ ok: true, date: target, target: "channel", counts, imgErr: [...imgErr.keys()] });
    return;
  }
  const sent = [];
  for (const uid of recipients) {
    try { for (const c of tagged) discord("dm", String(uid), c); sent.push(String(uid)); }
    catch (e) { sent.push({ uid: String(uid), err: e?.message ?? String(e) }); }
  }
  out({ ok: true, date: target, recipients: sent, counts, imgErr: [...imgErr.keys()] });
}

// ── nhac: nhắc inline TỰ DỌN (thay report --channel). Mỗi lượt quét cửa sổ ~N ngày,
//    tính tập lỗi hiện tại (3 loại), đối chiếu tin nhắc đã lưu (_rep):
//      • lỗi MỚI chưa nhắc → reply vào tin của người đó + lưu repMsgId.
//      • ĐÃ nhắc mà NAY hết lỗi (trong cửa sổ) → xoá tin nhắc + bỏ khỏi _rep.
//      • đã nhắc & còn lỗi → im (không spam).
//    3 loại: (SYNTAX) có từ khoá check-in/out nhưng thiếu ngày/giờ · (IMG) gửi ảnh mà ngày đó chưa có
//    dòng trong sổ · (PARTIAL) sổ ngày đó chỉ có 1 chiều vào/ra. "Đã sửa" = tin parse được / có dòng / đủ 2 chiều.
const T = { SYNTAX: "syntax", IMG: "img", PARTIAL: "partial", NGAY_SAI: "ngay-sai", BU_XA: "bu-xa" };
const cauSaiCuPhap = (ten) => `${ten} ơi, em chưa đọc được cú pháp chấm công. Gõ đủ **ngày · check in/out · giờ** giúp em nhé, ví dụ: \`25/6 - checkin - 8:12\`.`;
// Lỗi của MỘT tin theo chữ (SYNTAX / NGAY_SAI / BU_XA / IMG) → { type, text } | null. IMG ở đây chưa xét sổ (bước B của nhac lọc).
// xacNhan = xacNhanBu(lô tin): tin gốc đã được trả lời "bù" thì hết lỗi bù xa.
export function loiNhacTin(m, ten, cfg, xacNhan) {
  if (laTinXacNhanBu(m)) return null; // tin trả lời "bù" thuần là xác nhận, không bao giờ là lỗi
  // Chấm hộ nhiều người (kể cả khi tin ĐỌC ĐƯỢC): bot chỉ ghi cho người gửi nên không ghi.
  // Báo chung là SAI CÚ PHÁP — không cần lời nhắc riêng.
  // XÉT TRƯỚC mọi lỗi ngày, khớp thứ tự trong run(): đây là chặn NẶNG hơn (bot không ghi được công
  // cho người kia dù ngày có đúng), nên phải nói lỗi này trước, tránh sửa xong ngày lại bị nhắc vòng hai.
  if (chamHoNhieuNguoi(m.content, cfg)) return { type: T.SYNTAX, text: cauSaiCuPhap(ten) };
  // NGÀY Ở TƯƠNG LAI — nói rõ sai ở đâu. Báo "sai cú pháp" tại đây là đánh đố người đọc:
  // cú pháp đúng đủ 3 thành phần, chỉ mỗi con số ngày là bất khả (chấm cho ngày chưa xảy ra).
  const ngayTuongLai = dongNgayTuongLai(m.content, m.timestamp);
  if (ngayTuongLai.length) {
    const x = ngayTuongLai[0];
    return { type: T.NGAY_SAI, text: `${ten} ơi, tin này ghi ngày **${x.date}** nhưng gửi ngày ${x.ngayTin} — chưa tới ngày đó nên em chưa ghi sổ. Sửa lại ngày giúp em nhé.` };
  }
  // BÙ CHẤM QUÁ XA, chưa xác nhận — dòng đó KHÔNG được ghi (Dũng chốt 2026-10-13): nói rõ chưa ghi + hai cách sửa.
  const recs = parseRecords(m.content, m.timestamp);
  const xa = daXacNhanBu(m, xacNhan) ? null : recs.find((r) => r.buLui > NGUONG_BU_LUI);
  if (xa) return { type: T.BU_XA, text: `${ten} ơi, tin này chấm cho ngày **${xa.date}** (cách ${xa.buLui} ngày trước) nên em chưa ghi. Gõ nhầm thì sửa lại ngày trong tin; đúng là chấm bù thì trả lời "bù" vào tin này (hoặc thêm chữ "bù" vào tin) nhé.` };
  if (recs.length) return null;
  // Khớp bộ lọc discord.mjs (nhận cả in/out trơ) — lệch thì tin lọt vào mà không ai nhắc.
  if (TU_IN_OUT.test(m.content || "")) return { type: T.SYNTAX, text: cauSaiCuPhap(ten) };
  if ((m.attachments?.length ?? 0) > 0) return { type: T.IMG, text: `${ten} ơi, em thấy ảnh nhưng chưa có cú pháp để ghi sổ. Gõ kèm giúp em: **ngày · check in/out · giờ** nhé.` };
  return null;
}

export async function nhac(args, io = ioThat()) {
  const { loadConfig, getSheets, readChannel, getProcessed, loadReps, saveReps, readMemberDays, deleteMsg, replyGetId, out } = io;
  const dry = args.includes("--dry");
  const daysArg = args.find((a) => a.startsWith("--days="));
  const days = daysArg ? Math.max(1, Number(daysArg.slice(7))) : NHAC_NGAY;
  const cfg = loadConfig(); RATE = cfg.rate ?? RATE;
  const stateId = cfg.stateSheetId;
  if (!stateId) fail("members.json thiếu stateSheetId");
  const sheets = getSheets();
  // MỌI member đều vào diện nhắc (2026-07-18: đã bỏ cờ imageOnly — tất cả phải gõ đủ cú pháp
  // ngày · check in/out · giờ, không còn kiểu "chấm hộ 2kt" hay để giờ nằm trong ảnh).
  const byId = new Map((cfg.members ?? []).filter((m) => m.userId && m.tab).map((m) => [m.userId, m]));

  // Cửa sổ tin gần đây + tập ngày N gần nhất (DD/MM/YYYY).
  const sinceMs = Date.now() - days * 86400000;
  // Bỏ luôn tin đăng TRƯỚC mốc bắt đầu nhắc (không nhắc về việc thuộc rule cũ).
  const ganDay = readChannel("none").messages ?? [];
  // Trả lời "bù" chỉ làm hết lỗi bù xa khi run đã GHI dòng giữ lại (run chạy trước nhac, chỉ đánh dấu tin trả lời sau khi ghi) —
  // có tin trả lời thôi chưa đủ (fix round 1, I1). Trả lời vào lời nhắc (kể cả đã xoá) → tin gốc qua _rep.
  const processed = await getProcessed(sheets, stateId);
  const stored = await loadReps(sheets, stateId);
  const gocTheoRep = noiQuaRep(stored);
  const ganDayNoi = ganDay.map((m) => (m.replyTo && gocTheoRep.has(String(m.replyTo)) ? { ...m, replyTo: gocTheoRep.get(String(m.replyTo)) } : m));
  const xacNhan = new Map([...xacNhanBu(ganDayNoi, { cfg, byId })].filter(([, tl]) => processed.has(tl)));
  const win = ganDay.filter((m) => Date.parse(m.timestamp) >= sinceMs && byId.has(m.authorId)
    && dkey(vnDateStr(m.timestamp)) >= MOC_BAT_DAU_NHAC);
  // Phủ days+1 ngày: tin đăng ở RÌA cửa sổ thời gian có thể mang ngày = today-days → cần đọc sổ ngày đó để kiểm IMG/PARTIAL.
  // Ngày trước MOC_BAT_DAU_NHAC bị loại → PARTIAL không xét, IMG không kiểm ⇒ không nhắc.
  const recentDates = [];
  for (let i = 0; i <= days; i++) {
    const d = new Date(Date.now() - i * 86400000);
    const ds = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    if (dkey(ds) >= MOC_BAT_DAU_NHAC) recentDates.push(ds);
  }

  // Ngày HÔM NAY: thiếu giờ RA của hôm nay KHÔNG bao giờ bị nhắc (ngày chưa kết thúc, có người làm khuya).
  const nowVN = new Date();
  const homNay = `${pad(nowVN.getDate())}/${pad(nowVN.getMonth() + 1)}/${nowVN.getFullYear()}`;

  const issues = new Map();            // key → { type, target, uid, name, date, text }
  const msgByPersonDate = new Map();   // `${uid}|${date}` → msgId (mới nhất) để rep PARTIAL
  const sidesByPersonDate = new Map(); // `${uid}|${date}` → {in,out} người ĐÃ gõ chiều nào trong kênh (kể cả tin đã sửa)

  // A) Duyệt tin: SYNTAX + IMG; dựng msgByPersonDate + sidesByPersonDate.
  for (const m of win) {
    const member = byId.get(m.authorId);
    const recs = parseRecords(m.content, m.timestamp);
    for (const r of recs) {
      const k = `${m.authorId}|${r.date}`;
      msgByPersonDate.set(k, m.id);
      const sd = sidesByPersonDate.get(k) || { in: false, out: false };
      if (r.type === "checkin") sd.in = true; else if (r.type === "checkout") sd.out = true;
      sidesByPersonDate.set(k, sd);
    }
    const loi = loiNhacTin(m, member.name, cfg, xacNhan);
    if (loi) issues.set(`msg|${m.id}`, { ...loi, target: m.id, uid: m.authorId, name: member.name, date: vnDateStr(m.timestamp) });
  }

  // B) Đọc sổ những người có mặt trong cửa sổ → lọc IMG đã có dòng + tìm PARTIAL.
  const dayCache = new Map();
  for (const uid of new Set(win.map((m) => m.authorId))) dayCache.set(uid, await readMemberDays(sheets, cfg, byId.get(uid), recentDates));
  // IMG: ngày đó đã có dòng (in/out) → hết lỗi, bỏ.
  for (const [key, iss] of [...issues]) {
    if (iss.type !== T.IMG) continue;
    if (coDong(dayCache.get(iss.uid)?.get(iss.date))) issues.delete(key);
  }
  // PARTIAL: sổ ngày đó chỉ 1 chiều (không phải nghỉ) → nhắc vào tin ghi ngày đó.
  for (const [uid, dm] of dayCache) {
    const member = byId.get(uid);
    for (const date of recentDates) {
      const d = dm.get(date);
      if (!d) continue;
      // "Đã có chiều" = sổ CÓ giờ HOẶC người đã gõ chiều đó trong kênh (sổ trễ / tin sửa sau khi bot xử lý / imageOnly).
      const ms = sidesByPersonDate.get(`${uid}|${date}`) || { in: false, out: false };
      const hasIn = d.inT !== "" || ms.in, hasOut = d.outT !== "" || ms.out;
      if (hasIn === hasOut) continue;                 // đủ 2 chiều hoặc nghỉ (không chiều nào) → bỏ
      if (/ngh|ốm|phép/i.test(d.note)) continue;      // đã đánh dấu nghỉ/ốm/phép → bỏ
      // THIẾU GIỜ RA chỉ tính khi NGÀY ĐÓ ĐÃ KẾT THÚC (sang ngày mới). Có người (vd sale) làm tới
      // khuya/quá 23:30, nhắc trong ngày là oan — kể cả cữ cron tối. Nên bỏ qua hoàn toàn ngày HÔM NAY.
      // (Thiếu giờ VÀO thì không phụ thuộc giờ giấc → vẫn nhắc bình thường.)
      if (date === homNay && hasIn && !hasOut) continue;
      const target = msgByPersonDate.get(`${uid}|${date}`);
      if (!target) continue;                          // không có tin trong cửa sổ để rep → bỏ
      const missing = hasIn ? "thiếu giờ check-out" : "thiếu giờ check-in";
      issues.set(`day|${uid}|${date}`, { type: T.PARTIAL, target, uid, name: member.name, date, text: `${member.name} ơi, ngày ${date} đang **${missing}** — bổ sung giúp em nhé.` });
    }
  }

  // C) Đối chiếu với _rep đã lưu (đọc ở đầu lệnh).
  const active = new Map(), toDelete = [], toAdd = [];
  for (const [key, s] of stored) {
    const iss = issues.get(key);
    if (iss && iss.type === s.type) active.set(key, s);                   // còn lỗi, cùng lý do → giữ
    else if (iss) toDelete.push({ key, ...s });                           // lý do đổi (vd ngay-sai → bu-xa) → xoá lời cũ, đăng lời mới (như sổ quỹ)
    else if (recentDates.includes(s.date)) toDelete.push({ key, ...s });  // trong cửa sổ & hết lỗi → xoá
    else active.set(key, s);                                              // ngoài cửa sổ → để yên
  }
  for (const [key, iss] of issues) if (!active.has(key)) toAdd.push({ key, iss });

  if (dry) {
    out({ ok: true, dry: true, days, cua_so_tin: win.length,
      se_nhac: toAdd.map((a) => ({ loai: a.iss.type, ai: a.iss.name, ngay: a.iss.date, tin: a.iss.target, noi_dung: a.iss.text })),
      se_xoa: toDelete.map((d) => ({ key: d.key, loai: d.type, ai: d.name, repMsgId: d.repMsgId })),
      dang_theo_doi: active.size });
    return;
  }

  // Thực thi: xoá trước, thêm sau.
  let deleted = 0;
  for (const d of toDelete) { if (d.repMsgId && deleteMsg(d.repMsgId)) deleted++; }
  for (const a of toAdd) {
    const repMsgId = replyGetId(a.iss.target, a.iss.text);
    active.set(a.key, { repMsgId: repMsgId || "", type: a.iss.type, date: a.iss.date, name: a.iss.name });
  }
  await saveReps(sheets, stateId, active);
  out({ ok: true, nhac_moi: toAdd.length, da_xoa: deleted, dang_theo_doi: active.size });
}

// ── sync-supabase: đẩy công ngày (tháng nay + tháng trước) từ Sheet → Supabase ──────
//    Đọc TOÀN BỘ khối tháng của mỗi tab (không match theo nhãn banner "Tháng N" — banner
//    không mang năm) rồi lọc theo NGÀY thật trong ô (đã có năm) khớp 1 trong 2 {tháng,năm}
//    mục tiêu. Tránh nhầm khi 1 tab có 2 khối cùng nhãn "Tháng N" ở 2 năm khác nhau.
function parseDateVN(s) {
  const m = String(s ?? "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? { d: Number(m[1]), m: Number(m[2]), y: Number(m[3]) } : null;
}
const isoDate = (dmy) => `${dmy.y}-${String(dmy.m).padStart(2, "0")}-${String(dmy.d).padStart(2, "0")}`;
function toTimeOrNull(v) {
  const m = String(v ?? "").trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}:00` : null;
}
function toNumOrNull(v) {
  const t = String(v ?? "").trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
// Mặc định: tháng hiện tại + tháng trước (vắt năm khi tháng hiện tại là tháng 1). --month=/--year= ghi đè tháng "hiện tại".
function monthsToSync(args) {
  const now = new Date();
  const mArg = args.find((a) => a.startsWith("--month="));
  const yArg = args.find((a) => a.startsWith("--year="));
  const m = mArg ? Number(mArg.slice(8)) : now.getMonth() + 1;
  const y = yArg ? Number(yArg.slice(7)) : now.getFullYear();
  const prevM = m === 1 ? 12 : m - 1;
  const prevY = m === 1 ? y - 1 : y;
  return [{ m, y }, { m: prevM, y: prevY }];
}
// Đọc mọi dòng công của 1 member khớp `months`, trả bản ghi cho upsertChamCong.
export async function readMemberRowsForMonths(sheets, cfg, member, months) {
  const sheetId = cfg.roots?.[member.type]?.sheetId;
  if (!sheetId || !member.tab) return [];
  const schema = schemaFor(member.type), STRIDE = strideOf(schema);
  const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: member.tab, valueRenderOption: "FORMATTED_VALUE" })).data.values ?? [];
  const banner = grid[0] ?? [];
  const rows = [];
  for (let c = 0; c < banner.length; c += STRIDE) {
    if (!/^Tháng\s+\d+/.test(String(banner[c] ?? "").trim())) continue;
    for (let ri = 2; ri < grid.length; ri++) {
      const row = grid[ri] || [];
      const raw = String(row[c] ?? "").trim();
      if (raw === "" || isFooter(raw)) break;
      const dmy = parseDateVN(raw);
      if (!dmy || !months.some((t) => t.m === dmy.m && t.y === dmy.y)) continue;
      rows.push({
        user_id: member.userId, ten: member.name, loai: member.type,
        ngay: isoDate(dmy),
        gio_vao: toTimeOrNull(row[c + 1]),
        gio_ra: toTimeOrNull(row[c + 2]),
        so_gio: toNumOrNull(row[c + 3]),
        lam_du_gio: schema.type === "official" ? String(row[c + 4] ?? "").trim() === "Đủ" : false,
        note: String(row[c + schema.noteCol0] ?? "").trim(),
      });
    }
  }
  return rows;
}
async function syncSupabase(args) {
  const dry = args.includes("--dry");
  const cfg = loadConfig();
  const sheets = getSheets();
  const months = monthsToSync(args);
  const members = (cfg.members ?? []).filter((m) => m.userId);

  const nguoiRows = members.map((m) => ({
    user_id: m.userId, ten: m.name, loai: m.type,
    email: m.email || "",
    hop_dong: m.hop_dong || (m.type === "official" ? "Chính thức" : "Thử việc"),
    trang_thai: m.trang_thai || "",
  }));

  let chamCongRows = [];
  for (const m of members.filter((x) => x.tab)) {
    chamCongRows.push(...(await readMemberRowsForMonths(sheets, cfg, m, months)));
  }

  // --dry: ĐỌC sheet + dựng bản ghi như thật nhưng KHÔNG ghi Supabase; in ra để soi trước go-live.
  if (dry) {
    const perNguoi = {};
    for (const r of chamCongRows) perNguoi[r.ten] = (perNguoi[r.ten] ?? 0) + 1;
    out({ ok: true, dry: true, months, nguoi_xet: nguoiRows.length, cham_cong_rows: chamCongRows.length, per_nguoi: perNguoi, mau: chamCongRows.slice(0, 3) });
    return;
  }

  // Chưa cấu hình secret Supabase → BỎ QUA (thoát 0) thay vì throw, kẻo làm hỏng bước `nhac` phía
  // sau trong workflow. Bật sync = thêm secret SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY vào repo.
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    out({ ok: true, skipped: true, ly_do: "Thiếu SUPABASE_URL/SERVICE_ROLE_KEY — bỏ qua sync (chưa go-live)." });
    return;
  }
  const nguoi = await upsertNguoi(nguoiRows);
  const chamCong = await upsertChamCong(chamCongRows);
  out({ ok: true, months, nguoi, cham_cong: chamCong });
}

// ── migrate-legacy: chuyển dữ liệu CŨ (mỗi người 1 file Sheet dọc + ảnh theo ngày) ─
//    sang cấu trúc MỚI (sheet chung, mỗi người 1 tab, tháng xếp NGANG; ảnh <Tên>/<MM-YYYY>/<DD>).
//    Idempotent: xoá sạch tab mới trước khi ghi; copy ảnh bỏ qua file trùng tên.
function nfRange(gid, r0, r1, c0, c1, type, pattern) {
  return { repeatCell: { range: { sheetId: gid, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: { numberFormat: { type, ...(pattern ? { pattern } : {}) } } }, fields: "userEnteredFormat.numberFormat" } };
}
async function clearTab(sheets, sheetId, tab, gid) {
  await retry(() => sheets.spreadsheets.values.clear({ spreadsheetId: sheetId, range: tab }));
  await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: [
    { unmergeCells: { range: { sheetId: gid } } },
    { updateCells: { range: { sheetId: gid }, fields: "userEnteredFormat,textFormatRuns" } },
  ] } });
}
// Copy ảnh từ <oldImgFolder>/<DD-MM-YYYY>/ sang <newMemberFolder>/<MM-YYYY>/<DD>/. Trả map "DD/MM/YYYY" → URL folder mới.
async function copyDayImages(drive, oldImgFolderId, newMemberFolderId) {
  const map = {};
  if (!oldImgFolderId || !newMemberFolderId) return map;
  const subs = (await dList(drive, { q: `'${oldImgFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, fields: "files(id,name)", pageSize: 1000 })).data.files ?? [];
  for (const sub of subs) {
    const mm = String(sub.name).match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (!mm) continue;
    const dateKey = `${mm[1]}/${mm[2]}/${mm[3]}`;
    const newDay = await dayFolderId(drive, newMemberFolderId, dateKey);
    const have = new Set(((await dList(drive, { q: `'${newDay}' in parents and trashed = false`, fields: "files(name)", pageSize: 1000 })).data.files ?? []).map((f) => f.name));
    const files = (await dList(drive, { q: `'${sub.id}' in parents and trashed = false`, fields: "files(id,name)", pageSize: 1000 })).data.files ?? [];
    for (const f of files) { if (have.has(f.name)) continue; await retry(() => drive.files.copy({ fileId: f.id, requestBody: { name: f.name, parents: [newDay] }, fields: "id" })); }
    map[dateKey] = folderUrl(newDay);
  }
  return map;
}
// Đọc sổ CŨ (dọc) → Map(month → [{date,inT,outT,link,note,flag}]).
async function readLegacyRows(sheets, legacySheetId, schema) {
  const meta = await ssGet(sheets, { spreadsheetId: legacySheetId });
  const tab = meta.data.sheets[0].properties.title;
  const grid = (await vGet(sheets, { spreadsheetId: legacySheetId, range: tab, valueRenderOption: "FORMATTED_VALUE" })).data.values ?? [];
  const byMonth = new Map();
  let curMonth = null;
  for (const row of grid) {
    const a = String(row?.[0] ?? "").trim();
    const bm = a.match(/^Tháng\s+(\d+)/);
    if (bm) { curMonth = Number(bm[1]); if (!byMonth.has(curMonth)) byMonth.set(curMonth, []); continue; }
    if (isFooter(a)) continue;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(a) && curMonth != null) {
      byMonth.get(curMonth).push({ date: a, inT: String(row[1] ?? "").trim(), outT: String(row[2] ?? "").trim(), detail: String(row[schema.detailCol0] ?? "").trim(), link: String(row[schema.linkCol0] ?? "").trim(), note: String(row[schema.noteCol0] ?? "").trim(), flag: String(row[schema.flagCol0] ?? "").trim() });
    }
  }
  return byMonth;
}
// Ghi 1 KHỐI tháng (bulk) tại cột c.
async function writeBlock(sheets, sheetId, tab, gid, schema, c, month, rows, linkByDate) {
  const n = rows.length, last = 2 + n;
  await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}1`, valueInputOption: "RAW", requestBody: { values: [[`Tháng ${month}`]] } });
  await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}2:${COL(c + schema.flagCol0)}2`, valueInputOption: "RAW", requestBody: { values: [schema.headers] } });
  await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c)}3:${COL(c)}${last}`, valueInputOption: "RAW", requestBody: { values: rows.map((r) => [r.date]) } });
  const body = rows.map((r, k) => [r.inT, r.outT, ...computedFormulas(schema, c, 3 + k), r.detail ?? "", "", r.note, r.flag]);
  await vUpdate(sheets, { spreadsheetId: sheetId, range: `${tab}!${COL(c + 1)}3:${COL(c + schema.flagCol0)}${last}`, valueInputOption: "USER_ENTERED", requestBody: { values: body } });
  const reqs = [
    { mergeCells: { range: { sheetId: gid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: c, endColumnIndex: c + schema.ncol }, mergeType: "MERGE_ALL" } },
    ...repeatCellReq(gid, 0, 1, c, c + schema.ncol, BANNER_FMT, false),
    ...repeatCellReq(gid, 1, 2, c, c + schema.ncol, HEADER_FMT, true),
    ...repeatCellReq(gid, 2, last, c, c + schema.ncol, DATA_FMT, true),
    nfRange(gid, 2, last, c, c + 1, "TEXT"),
    nfRange(gid, 2, last, c + 1, c + 3, "TIME", "hh:mm"),
    nfRange(gid, 2, last, c + 3, c + 4, "NUMBER", "0.00"),
  ];
  if (schema.type === "official") reqs.push({ repeatCell: { range: { sheetId: gid, startRowIndex: 2, endRowIndex: last, startColumnIndex: c + 4, endColumnIndex: c + 5 }, cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } }, fields: "userEnteredFormat.horizontalAlignment" } });
  await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: reqs } });
  const linkRows = rows.map((r) => { const url = linkByDate[r.date] || r.link || ""; return /^https?:\/\//.test(url)
    ? { values: [{ userEnteredValue: { stringValue: url }, userEnteredFormat: { textFormat: { foregroundColor: BLUE, underline: true } }, textFormatRuns: [{ startIndex: 0, format: { link: { uri: url }, foregroundColor: BLUE, underline: true } }] }] }
    : { values: [{ userEnteredValue: { stringValue: "" } }] }; });
  await bUpdate(sheets, { spreadsheetId: sheetId, requestBody: { requests: [{ updateCells: { rows: linkRows, fields: "userEnteredValue,userEnteredFormat.textFormat,textFormatRuns", range: { sheetId: gid, startRowIndex: 2, endRowIndex: last, startColumnIndex: c + schema.linkCol0, endColumnIndex: c + schema.linkCol0 + 1 } } }] } });
}
// Đổi tên folder ngày cũ "DD" → "DD/MM/YYYY" (suy MM/YYYY từ tên folder tháng "MM-YYYY").
//   Link minh chứng trong sheet trỏ theo ID nên KHÔNG đổi → vẫn bấm được sau khi đổi tên.
async function renameDays() {
  const cfg = loadConfig();
  const drive = getDrive();
  let renamed = 0, already = 0;
  for (const m of (cfg.members ?? [])) {
    if (!m.imageFolderId) continue;
    const months = (await dList(drive, { q: `'${m.imageFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, fields: "files(id,name)", pageSize: 1000 })).data.files ?? [];
    for (const mo of months) {
      const mm2 = String(mo.name).match(/^(\d{2})-(\d{4})$/); if (!mm2) continue;
      const [, mm, yyyy] = mm2;
      const days = (await dList(drive, { q: `'${mo.id}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, fields: "files(id,name)", pageSize: 1000 })).data.files ?? [];
      for (const day of days) {
        if (/^\d{2}$/.test(day.name)) {
          await retry(() => drive.files.update({ fileId: day.id, requestBody: { name: `${day.name}/${mm}/${yyyy}` }, fields: "id" }));
          renamed++;
        } else already++;
      }
    }
  }
  out({ ok: true, renamed, already });
}

// Dựng lại cột Link minh chứng từ cấu trúc ẢNH MỚI (<Tên>/<MM-YYYY>/<DD/MM/YYYY>).
//   Dùng khi link bị sai (vd re-migrate lúc ảnh legacy đã bị xoá). KHÔNG đụng dữ liệu khác.
async function relink(args) {
  const cfg = loadConfig();
  const sheets = getSheets(); const drive = getDrive();
  const only = args.find((a) => a.startsWith("--member="))?.slice(9);
  const members = (cfg.members ?? []).filter((m) => m.tab && cfg.roots?.[m.type]?.sheetId && m.imageFolderId && (!only || m.name === only));
  const res = [];
  for (const m of members) {
    const sheetId = cfg.roots[m.type].sheetId, schema = schemaFor(m.type), STRIDE = strideOf(schema);
    const gid = await getGid(sheets, sheetId, m.tab);
    const grid = (await vGet(sheets, { spreadsheetId: sheetId, range: m.tab })).data.values ?? [];
    const banner = grid[0] ?? [];
    let fixed = 0;
    for (let c = 0; c < banner.length; c += STRIDE) {
      if (!/^Tháng\s+\d+/.test(String(banner[c] ?? "").trim())) continue;
      for (let ri = 2; ri < grid.length; ri++) {
        const v = String((grid[ri] || [])[c] ?? "").trim();
        if (v === "" || isFooter(v)) break;
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) {
          await setEvidenceLink(sheets, sheetId, schema, gid, c, ri + 1, folderUrl(await dayFolderId(drive, m.imageFolderId, v)));
          fixed++;
        }
      }
    }
    res.push({ member: m.name, fixed });
  }
  out({ ok: true, relinked: res });
}

async function migrateLegacy(args) {
  const cfg = loadConfig(); RATE = cfg.rate ?? RATE;
  const sheets = getSheets(); const drive = getDrive();
  const only = args.find((a) => a.startsWith("--member="))?.slice(9);
  const skipImages = args.includes("--no-images");
  const members = (cfg.members ?? []).filter((m) => m.tab && cfg.roots?.[m.type]?.sheetId && m.legacy?.sheetId && (!only || m.name === only));
  const res = [];
  for (const m of members) {
    const sheetId = cfg.roots[m.type].sheetId, schema = schemaFor(m.type);
    const gid = await getGid(sheets, sheetId, m.tab);
    const linkByDate = skipImages ? {} : await copyDayImages(drive, m.legacy.imageFolderId, m.imageFolderId);
    const byMonth = await readLegacyRows(sheets, m.legacy.sheetId, schema);
    await clearTab(sheets, sheetId, m.tab, gid);
    const months = [...byMonth.keys()].sort((a, b) => a - b);
    let idx = 0, totalRows = 0;
    for (const mo of months) {
      const rows = byMonth.get(mo); if (!rows.length) continue;
      await writeBlock(sheets, sheetId, m.tab, gid, schema, idx * strideOf(schema), mo, rows, linkByDate);
      idx++; totalRows += rows.length;
    }
    res.push({ member: m.name, type: m.type, months, rows: totalRows, imgDates: Object.keys(linkByDate).length });
    out({ progress: m.name, rows: totalRows, imgDates: Object.keys(linkByDate).length });
  }
  out({ ok: true, migrated: res });
}

// Chỉ chạy CLI khi gọi trực tiếp (không chạy khi import để test).
if (LA_CLI) {
  const [cmd, ...args] = process.argv.slice(2);
  try {
    switch (cmd) {
      case "read":  out(readChannel(args[0] ?? "none")); break;
      case "parse": out(parseRecords(args.join(" "), new Date().toISOString())); break;
      case "run":   await run(args); break;
      case "apply-batch": await applyBatch(args[0]); break;
      case "sort": await sortAll(); break;
      case "totals": await totalsAll(); break;
      case "prep": await prep(); break;
      case "prep-images": await prepImages(args); break;
      case "setup-drive": await setupDrive(); break;
      case "migrate-legacy": await migrateLegacy(args); break;
      case "fill-absent": await fillAbsent(args); break;
      case "rename-days": await renameDays(); break;
      case "relink": await relink(args); break;
      case "set-cursor": { const cfg = loadConfig(); const v = args[0] === "now" ? nowSnowflake() : args[0]; await setCursor(getSheets(), cfg.stateSheetId, v); out({ ok: true, cursor: v }); break; }
      case "report": { const dry = args.includes("--dry"); const d = args.find((a) => a.startsWith("--date=")); const t = args.find((a) => a.startsWith("--to=")); await report({ dry, date: d ? d.slice(7) : null, to: t ? t.slice(5).split(",").map((s) => s.trim()).filter(Boolean) : null, channel: args.includes("--channel"), today: args.includes("--today") }); break; }
      case "nhac": await nhac(args); break;
      case "sync-supabase": await syncSupabase(args); break;
      default: fail(`Lệnh không hợp lệ: ${cmd}. Dùng: read | parse | run | apply-batch | sort | totals | fill-absent | prep | prep-images | setup-drive | migrate-legacy | rename-days | relink | set-cursor | report | nhac | sync-supabase`);
    }
  } catch (e) {
    fail(e?.message ?? String(e));
  }
}
