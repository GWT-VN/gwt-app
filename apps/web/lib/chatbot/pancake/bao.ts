/** Báo Discord gọn qua webhook (kênh thường, hoặc một bài Forum qua threadId). Webhook chỉ từ env, không vào lỗi/log. */
import { anPii } from "./an-pii.ts";
import { DAU_BOT } from "./loc.ts";

// chép từ GWT-ERP lib/chatbot/kenh/pancake/bao-discord.ts @c2f3719 (thoat, catDonVi)
/** Chữ của khách/bot không được thành markdown, link, nhắc @ Discord: `\` trước ký tự định dạng, `#` đầu dòng, U+200B sau `@`. */
export const thoat = (s: string) =>
  s.replace(/[\\*_~`|[\]<>]/g, "\\$&").replace(/^#/gm, "\\#").replaceAll("@", "@\u200b");
// Cắt theo đơn vị UTF-16, không để lại nửa surrogate pair.
const catDonVi = (s: string, n: number) => { let r = ""; for (const ch of s) { if (r.length + ch.length > n) break; r += ch; } return r; };
/** Chia thành các tin ≤ n đơn vị, ngắt ở xuống dòng; dòng dài hơn n thì chẻ (không xẻ surrogate). Không mất chữ (2026-12-08: anh Dũng review đủ tin). */
const chia = (s: string, n: number): string[] => {
  const manh = s.split("\n").flatMap((d) => { const r: string[] = []; do { const c = catDonVi(d, n); r.push(c); d = d.slice(c.length); } while (d); return r; });
  const ra: string[] = [];
  for (const m of manh) { if (ra.length && ra[ra.length - 1].length + 1 + m.length <= n) ra[ra.length - 1] += `\n${m}`; else ra.push(m); }
  return ra;
};
/** Tag gợi ý (demo 2026-12-08): chưa gắn thật trên Pancake, chỉ báo để anh Dũng duyệt cách gắn. */
const nhanTag = (tag?: string | null) => (tag ? ` · 🏷 ${sach(tag)} (gợi ý, chưa gắn)` : "");
/** Một dòng (tiêu đề, lý do). */
export const sach = (s: string) => thoat(s.replaceAll(DAU_BOT, "").replace(/\s+/g, " ").trim());
/** Khối trích dẫn giữ xuống dòng như khách thấy; nhiều tin cách nhau một dòng trích trống. */
export const trich = (tin: string[]) => tin
  .map((t) => thoat(t.replaceAll(DAU_BOT, "").split("\n").map((d) => d.replace(/\s+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim()))
  .filter(Boolean)
  .join("\n\n")
  .split("\n").map((d) => `> ${d || "\u200b"}`).join("\n");

/** `threadId`: webhook của kênh Forum bắt buộc đăng vào một bài (thiếu → Discord trả 400). */
export function taoBao(webhook: string, fetchImpl: typeof fetch = fetch, threadId?: string) {
  const url = threadId ? `${webhook}?thread_id=${encodeURIComponent(threadId)}` : webhook;
  const gui = async (content: string, ping?: string) => {
    for (const [i, phan] of chia(content, 2000).entries()) await guiMot(phan, i === 0 ? ping : undefined);
  };
  const guiMot = async (content: string, ping?: string) => {
    let r: Response;
    try {
      r = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content, allowed_mentions: { parse: [], roles: ping ? [ping] : [] } }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch { throw new Error("DISCORD_MANG"); } // lỗi gốc có thể chứa URL webhook (token) → chỉ ném mã
    if (!r.ok) throw new Error(`DISCORD_HTTP_${r.status}`);
  };
  return {
    daGui: (o: { kenh: string; nhom: string; tomTat: string; tin: string[]; thu: boolean; mau?: boolean; khach?: string; tag?: string | null }) =>
      gui([`${o.mau ? "📝 MẪU — NV đã trả lời, bot không gửi · " : `✉️ ${o.thu ? "THỬ — chưa gửi · " : ""}`}${o.kenh} · ${o.nhom} · ${sach(o.tomTat)}${nhanTag(o.tag)}`,
        ...(o.khach?.trim() ? [`💬 ${sach(anPii(o.khach))}`] : []), ...(o.tin.length ? [trich(o.tin)] : [])].join("\n")),
    chuyenNguoi: (o: { kenh: string; nhom: string; lyDo: string; tomTat: string; khieuNai: boolean; ping?: string; tag?: string | null }) =>
      gui(`🙋 ${o.khieuNai ? `🔴 ${o.ping ? `<@&${o.ping}> ` : ""}` : ""}${o.kenh} · ${o.nhom} · ${sach(o.lyDo)} · ${sach(o.tomTat)}${nhanTag(o.tag)}`, o.khieuNai ? o.ping : undefined),
    // anh Dũng chốt 2026-11-27: khách để lại SĐT chờ tư vấn → báo NV ngay. Không đăng số (PII): NV mở hội thoại trên Pancake.
    sdt: (o: { kenh: string; nhom: string; tomTat: string; tag?: string | null }) =>
      gui(`📞 ${o.kenh} · khách để lại SĐT chờ tư vấn · ${o.nhom} · ${sach(o.tomTat)} — NV gọi lại giúp${nhanTag(o.tag)}`),
    loi: (o: { kenh: string; ma: string }) => gui(`⚠️ ${o.kenh} · gửi hỏng ${sach(o.ma)} — NV trả lời giúp`),
  };
}
