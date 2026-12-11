// chép từ GWT-ERP lib/chatbot/kenh/pancake/gui-the.ts @4996009
/**
 * Gửi MỘT thẻ trả lời nhanh cho khách (spec 2026-10-26 gửi thẻ §4.2–4.3): dựng danh sách tin từ các tin đã chọn của thẻ, rồi gửi
 * theo hai pha — tải + đẩy đủ ảnh trước, xong mới gửi tin đầu (hỏng một ảnh thì khách không nhận gì, không nửa thẻ). Không gọi
 * mạng trực tiếp: mọi lệnh tới Pancake đi qua cửa gui-khach.ts mà nơi gọi tiêm vào.
 */
import type { TepGui } from "./tai-anh.ts";
import { DAU_BOT } from "./loc.ts";
import { tinCuaThe } from "./the-tra-loi.ts";

/** Nghỉ giữa hai tin gửi khách (luot.ts dùng chung). */
export const CHO_GIUA_TIN_MS = 1000;
export const NV_VAO_GIUA = "NV_VAO_GIUA";

export type MucGui = { loai: "chu"; chu: string } | { loai: "anh"; anh: readonly string[]; nhan: string };

// chị Trang 2026-12-11: "không nhắn rời rạc thành nhiều bubble" — các mục chữ liền nhau gom thành MỘT tin, đoạn cách một dòng
// trống (thay luật tách ~300 ký tự / mỗi máy một tin của anh Dũng 03/12, 07/12). Ảnh vẫn là tin riêng. Chỉ chia ở ranh giới đoạn
// khi vượt trần tin Messenger (2000 ký tự, chừa in đậm + dấu bot).
const TRAN_TIN = 1900;
export function gopChu(muc: readonly MucGui[]): MucGui[] {
  const ra: MucGui[] = [];
  for (const m of muc) {
    const truoc = ra.at(-1);
    if (m.loai === "chu" && truoc?.loai === "chu") {
      const noi = `${truoc.chu.replace(DAU_BOT, "")}\n\n${m.chu}`;
      if (noi.length <= TRAN_TIN) { ra[ra.length - 1] = { loai: "chu", chu: noi }; continue; }
    }
    ra.push(m);
  }
  return ra;
}

/** Nghỉ giữa hai lần đẩy ảnh: ≤ 4 lời gọi / giây / page (Pancake cho 5). */
const NGHI_GIUA_ANH_MS = 250;
const TOI_DA_ANH_MOT_TIN = 30; // cùng trần gui-khach.ts (openapi InboxMessage, Facebook)

/** Mỗi tin đã chọn: chữ (nếu có, kết DAU_BOT để job nhận ra tin bot) rồi ảnh (nếu có) — đúng thứ tự trong thẻ. */
export function dungMucGuiThe(ten: string, tin: readonly number[]): MucGui[] {
  return tinCuaThe(ten, tin).flatMap((t): MucGui[] => [
    ...(t.chu.trim() ? [{ loai: "chu" as const, chu: `${t.chu.trim()}${DAU_BOT}` }] : []),
    ...(t.anh.length ? [{ loai: "anh" as const, anh: t.anh, nhan: `${t.anh.length} ảnh — thẻ ${ten} tin ${t.so}` }] : []),
  ]);
}

export interface PhuThuocGuiThe {
  taiAnh(url: string, i: number): Promise<TepGui | null>;
  taiLenAnh(tep: TepGui): Promise<string>;
  gui(conversationId: string, chu: string): Promise<string>;
  guiAnh(conversationId: string, contentIds: readonly string[]): Promise<string>;
  nghi(ms: number): Promise<unknown>;
  /** Hỏi lại trước mỗi tin sau tin đầu: true = NV đã vào giữa chừng → dừng, trả loi NV_VAO_GIUA (2026-12-08: bot và NV gửi xen kẽ). */
  dung?(): Promise<boolean>;
}

const maLoi = (e: unknown) => (e instanceof Error && /^[A-Za-z][A-Za-z0-9_]{2,63}$/.test(e.message) ? e.message : "GUI_THE_LOI");

/** `daGui` = các mục đã tới khách (theo thứ tự); `loi` null = gửi đủ. Không thử lại tin nào (gửi trùng tệ hơn gửi thiếu). */
export async function guiThe(muc: readonly MucGui[], d: PhuThuocGuiThe, conversationId: string):
  Promise<{ daGui: MucGui[]; ids: string[]; loi: string | null }> {
  // Pha 1: chuẩn bị — mã ảnh có hạn dùng nên đẩy ngay trước khi gửi, trong cùng lượt.
  // Quá trần ảnh một tin (Facebook 30) → chặn trước khi đẩy / gửi gì: phát hiện ở pha 2 là đã gửi nửa thẻ.
  if (muc.some((m) => m.loai === "anh" && m.anh.length > TOI_DA_ANH_MOT_TIN)) return { daGui: [], ids: [], loi: "GUI_ANH_QUA_30" };
  const maAnh = new Map<MucGui, string[]>();
  let dem = 0;
  try {
    for (const m of muc) {
      if (m.loai !== "anh") continue;
      const ids: string[] = [];
      for (const [i, u] of m.anh.entries()) {
        const tep = await d.taiAnh(u, i);
        if (!tep) return { daGui: [], ids: [], loi: "GUI_THE_ANH_HONG" };
        if (dem++) await d.nghi(NGHI_GIUA_ANH_MS);
        ids.push(await d.taiLenAnh(tep));
      }
      maAnh.set(m, ids);
    }
  } catch (e) {
    return { daGui: [], ids: [], loi: maLoi(e) };
  }
  // Pha 2: gửi theo thứ tự; hỏng thì dừng — tin sau không gửi (lệch thứ tự còn tệ hơn thiếu).
  const daGui: MucGui[] = [];
  const ids: string[] = [];
  for (const [i, m] of muc.entries()) {
    if (i) await d.nghi(CHO_GIUA_TIN_MS);
    if (i && d.dung && await d.dung().catch(() => false)) return { daGui, ids, loi: NV_VAO_GIUA };
    try {
      ids.push(m.loai === "chu" ? await d.gui(conversationId, m.chu) : await d.guiAnh(conversationId, maAnh.get(m)!));
      daGui.push(m);
    } catch (e) {
      return { daGui, ids, loi: maLoi(e) };
    }
  }
  return { daGui, ids, loi: null };
}
