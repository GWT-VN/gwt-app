#!/usr/bin/env node
// Báo cáo sổ quỹ hằng ngày → DM nhiều người. THUẦN NODE (Task Scheduler gọi thẳng node).
// Đọc THẲNG 2 file Sheet / 3 tab (channels.json _books — Trang "Sổ quỹ"; Hiền "Sổ tiền mặt" + "Sổ tạm ứng"):
// Tồn quỹ mỗi quỹ · thu/chi hôm nay · CÓ-HĐ chưa hoàn ứng.
//   node xet-duyet-chi-phi/report.mjs [--dry] [--date=dd/mm/yyyy]
// Cần .env: DISCORD_BOT_TOKEN, REPORT_RECIPIENTS.

import { readFileSync, appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { google } from "googleapis";
import { getAuthClient } from "../lib/google-auth.mjs";
import { reportDayDMY } from "./books.mjs";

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
// KHÔNG lấy thẳng ngày trên đồng hồ: cron GitHub trễ 1-2 tiếng có hệ thống, lượt cuối ngày trễ qua nửa đêm
// là báo cáo "Thu 0đ · Chi 0đ" im lặng. reportDayDMY() lùi về hôm trước nếu chạy trong 00:00–05:59 giờ VN;
// --date= gõ tay thắng tuyệt đối. Hàm nằm ở books.mjs. Gán lại mỗi lần guiBaoCao() chạy.
let todayDMY = reportDayDMY(new Date(), dateArg);
const vnd = (n) => (Number(n) || 0).toLocaleString("vi-VN");
const num = (v) => Number(String(v ?? "").replace(/[^\d.-]/g, "")) || 0;
// dd/mm/yyyy từ ô ngày — chấp nhận cả CHUỖI lẫn SỐ SERIAL (Sheets tự đổi ngày → serial).
const dmy = (v) => {
  if (typeof v === "number" && v > 0) { const d = new Date(Math.round((v - 25569) * 86400000)); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; }
  const m = String(v ?? "").match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); return m ? `${pad(m[1])}/${pad(m[2])}/${m[3]}` : "";
};
const monthOf = (dstr) => (dstr && dstr.length >= 10 ? dstr.slice(3) : "");
const thisMonth = monthOf(todayDMY);

// 3 quỹ = 3 (file, tab). Sổ Hiền có 2 tab trong CÙNG 1 file.
const SOURCES = [
  { key: "trang", label: "Quỹ chị Trang", book: "trang", tab: BOOKS.trang?.tabs.default },
  { key: "hien_tienmat", label: "Tiền mặt — chị Hiền", book: "hien", tab: BOOKS.hien?.tabs.tienmat },
  { key: "hien_tamung", label: "Tạm ứng — chị Hiền", book: "hien", tab: BOOKS.hien?.tabs.tamung },
];

async function readBooks() {
  const sheets = google.sheets({ version: "v4", auth: getAuthClient() });
  const out = {};
  for (const s of SOURCES) {
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: BOOKS[s.book].sheetId, range: `${s.tab}!A2:M`, valueRenderOption: "UNFORMATTED_VALUE",
    });
    out[s.key] = r.data.values || [];
  }
  return out;
}

// Sổ quỹ: Ngày idx1 · Hóa đơn idx4 · Thu idx5 · Chi idx6 · Đã hoàn ứng idx8.
function fundSummary(rows) {
  let thuAll = 0, chiAll = 0, tThu = 0, tChi = 0, coUnpaid = 0, coUnpaidCount = 0;
  for (const row of rows) {
    const thu = num(row[5]), chi = num(row[6]);
    if (!thu && !chi) continue;
    thuAll += thu; chiAll += chi;
    if (dmy(row[1]) === todayDMY) { tThu += thu; tChi += chi; }
    if (String(row[4] ?? "").trim() === "Có" && String(row[8] ?? "").trim() !== "Đã hoàn") { coUnpaid += chi; coUnpaidCount++; }
  }
  return { ton: thuAll - chiAll, todayThu: tThu, todayChi: tChi, coUnpaid, coUnpaidCount };
}

function fundBlock(label, s) {
  return [
    `💵 **${label}**`,
    `• Hôm nay — Thu: **${vnd(s.todayThu)}đ** · Chi: **${vnd(s.todayChi)}đ**`,
    `• Tồn quỹ: **${vnd(s.ton)}đ**`,
    `• CÓ HĐ chưa hoàn ứng: ${vnd(s.coUnpaid)}đ (${s.coUnpaidCount} khoản)`,
    ``,
  ];
}

function buildMessage(s) {
  const L = [`📋 **SỔ QUỸ TIỀN MẶT GWT — ${todayDMY}**`, ``];
  for (const src of SOURCES) L.push(...fundBlock(src.label, s[src.key]));
  L.push(`⏰ Nhắc **tick cột "Đã hoàn ứng"** khi công ty hoàn tiền cho quỹ.`, ``);
  L.push(`📊 Sổ Trang: https://docs.google.com/spreadsheets/d/${BOOKS.trang.sheetId}`);
  L.push(`📊 Sổ Hiền (2 tab): https://docs.google.com/spreadsheets/d/${BOOKS.hien.sheetId}`);
  return L.join("\n");
}

async function dm(userId, text) {
  const ch = await (await fetch(`${API}/users/@me/channels`, { method: "POST", headers: { Authorization: `Bot ${TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify({ recipient_id: userId }) })).json();
  if (!ch.id) throw new Error("Không mở được DM tới " + userId);
  const r = await fetch(`${API}/channels/${ch.id}/messages`, { method: "POST", headers: { Authorization: `Bot ${TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify({ content: text }) });
  if (!r.ok) throw new Error("Gửi DM lỗi " + r.status + " tới " + userId);
}

export async function guiBaoCao({ dateArg } = {}) {
  if (!TOKEN()) die("Thiếu DISCORD_BOT_TOKEN");
  const RECIPIENTS = (process.env.REPORT_RECIPIENTS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!RECIPIENTS.length) die("Thiếu REPORT_RECIPIENTS");
  if (!BOOKS.trang || !BOOKS.hien) die("channels.json thiếu _books (trang/hien)");
  todayDMY = reportDayDMY(new Date(), dateArg);
  try {
    const t = await readBooks();
    const s = Object.fromEntries(SOURCES.map((src) => [src.key, fundSummary(t[src.key])]));
    const msg = buildMessage(s);
    if (dry) { logLine("[DRY] sẽ gửi tới " + RECIPIENTS.join(", ") + "\n" + msg); return; }
    for (const uid of RECIPIENTS) { try { await dm(uid, msg); logLine("✓ đã gửi " + uid); } catch (e) { logLine("✗ " + uid + ": " + e.message); } }
    logLine("Xong báo cáo " + todayDMY);
  } catch (e) { die("báo cáo: " + (e?.message ?? e)); }
}

if (LA_CLI) {
  process.chdir(ROOT);
  guiBaoCao({ dateArg });
}
