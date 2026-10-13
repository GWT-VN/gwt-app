#!/usr/bin/env node
// Helper Discord REST API cho Routine chi phí ứng trước.
// Cách dùng:
//   node lib/discord.mjs fetch-new <afterMessageId|none>
//   node lib/discord.mjs download <url> <localPath>
//   node lib/discord.mjs reply <messageId> '<text>'    → {ok, id} (id = tin rep, để xoá tự động sau)
//   node lib/discord.mjs react <messageId> <emoji>
//   node lib/discord.mjs delete <messageId>            → xoá 1 tin (404 = đã xoá → coi như xong)
//   node lib/discord.mjs dm <userId> '<text>'
// Output: JSON ra stdout. Lỗi: JSON {error} ra stderr + exit 1.

import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";

const API = "https://discord.com/api/v10";
const TOKEN = process.env.DISCORD_BOT_TOKEN;
// Kênh làm việc: ưu tiên CHANNEL_ID (mỗi tính năng truyền kênh riêng),
// fallback EXPENSE_CHANNEL_ID để tính năng chi phí cũ chạy y nguyên.
const CHANNEL_ID = process.env.CHANNEL_ID || process.env.EXPENSE_CHANNEL_ID;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic"];
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function fail(msg) {
  process.stderr.write(JSON.stringify({ error: msg }) + "\n");
  process.exit(1);
}

function ok(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

async function api(method, route, body) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${API}${route}`, {
      method,
      headers: {
        Authorization: `Bot ${TOKEN}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429) {
      // rate limit — chờ theo retry_after rồi thử lại
      const data = await res.json().catch(() => ({}));
      const wait = Math.ceil((data.retry_after ?? 1) * 1000) + 100;
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Discord API ${res.status} ${method} ${route}: ${text.slice(0, 300)}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }
  throw new Error(`Discord API rate-limited quá 3 lần: ${method} ${route}`);
}

// Snowflake → timestamp (ms)
function snowflakeToMs(id) {
  // Snowflake Discord: 22 bit thấp là sequence/worker, timestamp nằm ở bit 22 trở lên.
  // ⚠️ Trước đây dịch 19 → ra năm 2104 → mốc cắt 7 ngày KHÔNG BAO GIỜ đúng ⇒ fetch-new "none"
  // kéo về TOÀN BỘ lịch sử kênh thay vì 7 ngày. Sửa 2026-07-18.
  return Number(BigInt(id) >> 22n) + 1420070400000;
}

// Gom attachment của chính tin + của các tin được FORWARD (message_snapshots).
function allAttachments(msg) {
  const list = [...(msg.attachments ?? [])];
  for (const s of msg.message_snapshots ?? []) {
    list.push(...(s.message?.attachments ?? []));
  }
  return list;
}

// Nội dung text: ưu tiên tin gốc, nếu trống thì lấy từ tin forward.
function messageContent(msg) {
  if (msg.content) return msg.content;
  return (msg.message_snapshots ?? [])
    .map((s) => s.message?.content || "")
    .filter(Boolean)
    .join(" ");
}

function pickImageAttachments(msg) {
  return allAttachments(msg).filter((a) => {
    const ct = (a.content_type ?? "").toLowerCase();
    if (IMAGE_TYPES.some((t) => ct.startsWith(t))) return true;
    return /\.(jpe?g|png|webp|gif|heic)$/i.test(a.filename ?? "");
  });
}

// ── Xác nhận chấm bù ngày lệch xa (Dũng chốt 2026-10-13: hỏi lại trước; trả lời "bù" vào tin là xác nhận) ──
// Chữ "bù" nguyên từ: đúng b-u mang dấu huyền hoặc không dấu — "bù", "bu", "bu`" (VIQR), hoa/thường, dựng sẵn hay tổ hợp.
// Dấu khác ("bú", "bụ", "bũ", "bủ") là chữ khác, không tính (fix round 1, M4).
export const coChuBu = (s) => /(?<![\p{L}\p{N}])b(?:ù|u`?)(?![\p{L}\p{N}])/u.test(String(s ?? "").normalize("NFC").toLowerCase());
// Chữ của tin xác nhận THUẦN: có "bù", KHÔNG ngày / giờ (ngữ pháp parseLine), KHÔNG từ in/out — có một trong các thứ đó là tin
// chấm công thường, đi đúng đường cũ (fix round 1, I2). Ảnh: nơi gọi tự kiểm (tin có ảnh không phải xác nhận thuần).
export const laChuXacNhanBu = (s) => coChuBu(s) && !/\d{1,2}[\/.]\d{1,2}|\d{1,2}\s*[:hg;]|check\s*[-_ ]*(in|out)|\b(in|out)\b/i.test(String(s ?? ""));
// Id tin được trả lời (reply, KHÔNG phải forward). Trả lời vào lời nhắc của bot → đi tiếp MỘT bước tới tin lời nhắc đó trả lời
// (REST kèm sẵn referenced_message, không tốn thêm lần đọc). Không phải tin trả lời → null.
function traLoi(m) {
  const ref = m.message_reference;
  if (!ref?.message_id || (ref.type ?? 0) !== 0) return null;
  const r = m.referenced_message;
  return String(r?.author?.bot && r.message_reference?.message_id ? r.message_reference.message_id : ref.message_id);
}

// Bộ lọc + chuẩn hoá của fetch-new cho MỘT lô tin thô của REST (export để phiên Admin dùng đúng bộ lọc này cho từng tin).
export function chuanHoaTin(all, channelId = CHANNEL_ID) {
  return all
    .filter((m) => !m.author?.bot)
    .map((m) => ({
      id: m.id,
      authorId: m.author.id,
      authorName: m.author.global_name || m.author.username,
      content: messageContent(m),
      timestamp: m.timestamp,
      // Tin bị SỬA sau khi bot đã quét: con trỏ không đưa nó quay lại nữa → caller cần cờ này
      // để quét lại, nếu không sổ sẽ thiếu dữ liệu dù người dùng đã sửa đúng.
      editedAt: m.edited_timestamp ?? null,
      replyTo: traLoi(m),
      jumpLink: `https://discord.com/channels/${m.guild_id ?? "@me"}/${channelId}/${m.id}`,
      attachments: pickImageAttachments(m).map((a) => ({
        id: a.id,
        filename: a.filename,
        contentType: a.content_type ?? "",
        url: a.url,
        size: a.size,
      })),
    }))
    // Giữ tin CÓ ẢNH, HOẶC tin chỉ-chữ có từ khóa chấm công (nhiều người gửi ảnh + chữ ở 2 tin RIÊNG).
    // Nhận cả "in"/"out" ĐỨNG RIÊNG (\b để không dính Minh/binh/xin/Linh) — phải khớp với parseLine,
    // nếu không thì bộ đọc hiểu mà tin chẳng bao giờ tới nơi (đã xảy ra: "19/7 in 8h" bị bỏ im lặng).
    // + tin trả lời "bù" (không ngày giờ) — xác nhận chấm bù cho tin bị giữ vì ngày lệch xa.
    .filter((m) => m.attachments.length > 0 || /check\s*[-_ ]*(in|out)|\b(in|out)\b/i.test(m.content || "") || (m.replyTo && laChuXacNhanBu(m.content)));
}

// ── fetch-new ────────────────────────────────────────────────────────────────
async function fetchNew(afterId) {
  if (!TOKEN) fail("Thiếu DISCORD_BOT_TOKEN");
  if (!CHANNEL_ID) fail("Thiếu EXPENSE_CHANNEL_ID");

  const fetchAll = afterId === "all";                  // "all" → bỏ giới hạn 7 ngày (dùng cho backfill)
  const useAfter = afterId && afterId !== "none" && !fetchAll;
  const cutoffMs = fetchAll ? 0 : Date.now() - SEVEN_DAYS_MS; // không state: mặc định chỉ 7 ngày gần nhất
  const all = [];
  let cursor = useAfter ? afterId : null;

  // Phân trang: with `after` Discord trả tin CŨ → MỚI, tối đa 100/lần.
  // Không có state: đi lùi bằng `before` rồi cắt theo cutoff.
  if (useAfter) {
    for (;;) {
      const batch = await api("GET", `/channels/${CHANNEL_ID}/messages?after=${cursor}&limit=100`);
      if (!batch.length) break;
      // with after, Discord trả mới → cũ trong batch; đảo lại
      batch.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
      all.push(...batch);
      cursor = batch[batch.length - 1].id;
      if (batch.length < 100) break;
    }
  } else {
    let before = null;
    outer: for (;;) {
      const q = before ? `?before=${before}&limit=100` : `?limit=100`;
      const batch = await api("GET", `/channels/${CHANNEL_ID}/messages${q}`);
      if (!batch.length) break;
      for (const m of batch) {
        if (snowflakeToMs(m.id) < cutoffMs) break outer;
        all.push(m);
      }
      before = batch[batch.length - 1].id;
      if (batch.length < 100) break;
    }
    all.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  }

  const messages = chuanHoaTin(all);

  ok({ messages });
}

// ── get: MỘT tin theo id, qua đúng bộ lọc fetch-new → { message } (null: 404 / tin bot / bị lọc). Chấm công đọc tin gốc của trả
// lời "bù" khi tin đó đã ra khỏi lô 7 ngày (fix round 1, I1).
async function getOne(messageId) {
  if (!TOKEN || !CHANNEL_ID) fail("Thiếu DISCORD_BOT_TOKEN hoặc CHANNEL_ID");
  if (!/^\d{15,21}$/.test(String(messageId))) fail("message id không hợp lệ");
  let raw = null;
  try { raw = await api("GET", `/channels/${CHANNEL_ID}/messages/${messageId}`); }
  catch (e) { if (!/Discord API 404/.test(e.message ?? "")) throw e; }
  ok({ message: raw ? (chuanHoaTin([raw])[0] ?? null) : null });
}

// ── download ─────────────────────────────────────────────────────────────────
async function download(url, localPath) {
  const res = await fetch(url);
  if (!res.ok) fail(`Tải attachment thất bại: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(path.resolve(localPath)), { recursive: true });
  await writeFile(localPath, buf);
  ok({ ok: true, path: localPath, bytes: buf.length });
}

// ── reply / react / dm ───────────────────────────────────────────────────────
async function reply(messageId, text) {
  if (!TOKEN || !CHANNEL_ID) fail("Thiếu DISCORD_BOT_TOKEN hoặc EXPENSE_CHANNEL_ID");
  const created = await api("POST", `/channels/${CHANNEL_ID}/messages`, {
    content: text,
    message_reference: { message_id: messageId, fail_if_not_exists: false },
    allowed_mentions: { parse: ["users"] },
  });
  // Trả id tin rep vừa tạo → caller lưu lại để XOÁ tự động khi lỗi đã sửa.
  ok({ ok: true, id: created?.id ?? null });
}

// Gỡ phản ứng CỦA BOT khỏi 1 tin (vd gỡ ⚠️ khi người dùng đã sửa đúng). 404 = vốn không có → xong.
async function unreact(messageId, emoji) {
  if (!TOKEN || !CHANNEL_ID) fail("Thiếu DISCORD_BOT_TOKEN hoặc CHANNEL_ID");
  try {
    await api("DELETE", `/channels/${CHANNEL_ID}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`);
  } catch (e) {
    if (!/Discord API 404/.test(e.message ?? "")) throw e;
  }
  ok({ ok: true });
}

// Xoá 1 tin của bot (tin nhắc đã sửa xong). 404 = tin không còn → coi như đã xoá.
async function del(messageId) {
  if (!TOKEN || !CHANNEL_ID) fail("Thiếu DISCORD_BOT_TOKEN hoặc CHANNEL_ID");
  try {
    await api("DELETE", `/channels/${CHANNEL_ID}/messages/${messageId}`);
  } catch (e) {
    if (!/Discord API 404/.test(e.message ?? "")) throw e;
  }
  ok({ ok: true });
}

async function react(messageId, emoji) {
  if (!TOKEN || !CHANNEL_ID) fail("Thiếu DISCORD_BOT_TOKEN hoặc EXPENSE_CHANNEL_ID");
  await api(
    "PUT",
    `/channels/${CHANNEL_ID}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`
  );
  ok({ ok: true });
}

async function dm(userId, text) {
  if (!TOKEN) fail("Thiếu DISCORD_BOT_TOKEN");
  const channel = await api("POST", `/users/@me/channels`, { recipient_id: userId });
  await api("POST", `/channels/${channel.id}/messages`, { content: text });
  ok({ ok: true });
}

// Đăng 1 tin MỚI vào kênh (CHANNEL_ID). allowed_mentions rỗng → không ping ai (chỉ liệt kê tên).
async function send(text) {
  if (!TOKEN || !CHANNEL_ID) fail("Thiếu DISCORD_BOT_TOKEN hoặc CHANNEL_ID");
  await api("POST", `/channels/${CHANNEL_ID}/messages`, { content: text, allowed_mentions: { parse: [] } });
  ok({ ok: true });
}

// ── main ─────────────────────────────────────────────────────────────────────
// Chỉ chạy CLI khi gọi trực tiếp — import làm thư viện (chuanHoaTin) không được thoát process.
// realpath hai phía: chạy qua đường symlink (vd ~/Bots/…) vẫn nhận là CLI — lệch là lượt 00:30 đọc kênh ra chuỗi rỗng.
const LA_CLI = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const [cmd, ...args] = LA_CLI ? process.argv.slice(2) : [];
if (LA_CLI) try {
  switch (cmd) {
    case "fetch-new": await fetchNew(args[0]); break;
    case "get":       await getOne(args[0]); break;
    case "download":  await download(args[0], args[1]); break;
    case "reply":     await reply(args[0], args[1]); break;
    case "react":     await react(args[0], args[1]); break;
    case "unreact":   await unreact(args[0], args[1]); break;
    case "delete":    await del(args[0]); break;
    case "dm":        await dm(args[0], args[1]); break;
    case "send":      await send(args[0]); break;
    default:
      fail(`Lệnh không hợp lệ: ${cmd}. Dùng: fetch-new | download | reply | react | delete | dm | send`);
  }
} catch (err) {
  fail(err.message ?? String(err));
}
