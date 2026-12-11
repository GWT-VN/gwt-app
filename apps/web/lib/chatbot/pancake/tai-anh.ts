// chép từ GWT-ERP lib/chatbot/kenh/pancake/anh.ts @4996009 — tải ảnh thẻ trả lời nhanh từ CDN Pancake để gửi lại cho khách
/**
 * Tải ảnh khách gửi (Zalo) để đăng lại thành tệp đính kèm trên Forum (đo 2026-10-15: `url` ở content.pancake.vn, tải không
 * cần đăng nhập, ~120–370 KB). CHỈ GET, chỉ CDN của Pancake (https, *.pancake.vn) — link lạ không bao giờ được gọi. Hỏng gì
 * cũng trả null: bài vẫn đăng, chỉ thiếu ảnh đó.
 */
/** Một tệp ảnh đã tải (để đẩy lên Pancake). */
export interface TepGui { ten: string; kieu: string; du: Uint8Array<ArrayBuffer> }

export const TRAN_ANH = 8 * 1024 * 1024;
export const NGUON = /^https:\/\/([a-z0-9-]+\.)*pancake\.vn\//i;
const KIEU = /^image\/(jpeg|png|gif|webp)$/;

export function taoTaiAnh(fetchImpl: typeof fetch = fetch) {
  return async (url: string, i: number): Promise<TepGui | null> => {
    if (!NGUON.test(url)) return null;
    try {
      const r = await fetchImpl(url, { signal: AbortSignal.timeout(15_000) });
      const kieu = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!r.ok || !KIEU.test(kieu) || Number(r.headers.get("content-length")) > TRAN_ANH) return null;
      const du = new Uint8Array(await r.arrayBuffer());
      if (du.byteLength === 0 || du.byteLength > TRAN_ANH) return null;
      return { ten: `anh-${i + 1}.${kieu === "image/jpeg" ? "jpg" : kieu.slice(6)}`, kieu, du };
    } catch {
      return null;
    }
  };
}
