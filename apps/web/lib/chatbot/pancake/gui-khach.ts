// chép từ GWT-ERP lib/chatbot/kenh/pancake/gui-khach.ts @4996009 (đủ guiAnh/taiLenAnh — gửi thẻ kèm ảnh, 2026-11-30)
/**
 * CỬA DUY NHẤT gửi gì đó tới khách qua Pancake (đã chốt 2026-10-20) — mọi file khác trong thư mục này vẫn chỉ GET (guard
 * chi-mot-cua-gui.test.ts). Hai đích: tin inbox (`reply_inbox` — chữ, hoặc ảnh bằng `content_ids`) và đẩy ảnh lên
 * page (`upload_contents`, spec 2026-10-26 gửi thẻ §4.2). Chỉ được tạo khi tự gửi bật / lệnh gửi thử gõ GUI.
 * Pancake trả HTTP 200 cả khi chưa gửi được → phải xem `success` (openapi: "200 does not guarantee the message was sent").
 */
import type { TepGui } from "./tai-anh.ts";

const GOC = "https://pages.fm/api/public_api/v1";
/** Facebook: tối đa 30 content_ids một tin (openapi InboxMessage, đọc 2026-10-26). */
const TOI_DA_ANH_MOT_TIN = 30;
/** Đẩy ảnh chưa tới khách → được thử lại khi 429 / mạng hỏng; gửi tin thì không bao giờ thử lại. */
const THU_LAI_ANH = 2;

export class GuiKhachError extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.code = code; this.name = "GuiKhachError"; }
}

const sachMa = (s: unknown) => (typeof s === "string" ? s.replace(/[^A-Za-z0-9_]/g, "_").slice(0, 54) : "");

export function taoGuiKhach(
  pageId: string, token: string, fetchImpl: typeof fetch = fetch,
  nghi: (ms: number) => Promise<unknown> = (ms) => new Promise((ok) => setTimeout(ok, ms)),
) {
  const url = (duoi: string) => {
    const u = new URL(`${GOC}/pages/${encodeURIComponent(pageId)}${duoi}`);
    u.searchParams.set("page_access_token", token);
    return u;
  };
  const gui = (u: URL, body: string | FormData) => fetchImpl(u, {
    method: "POST", ...(typeof body === "string" ? { headers: { "content-type": "application/json" } } : {}), body,
    signal: AbortSignal.timeout(15_000),
  });

  /** Một tin `reply_inbox`; trả id tin. Hỏng → `GUI_KHACH_*`, KHÔNG thử lại: gửi trùng cho khách tệ hơn gửi thiếu. */
  async function guiTin(conversationId: string, noiDung: { message: string } | { content_ids: string[] }): Promise<string> {
    let r: Response;
    try {
      r = await gui(url(`/conversations/${encodeURIComponent(conversationId)}/messages`), JSON.stringify({ action: "reply_inbox", ...noiDung }));
    } catch { throw new GuiKhachError("GUI_KHACH_MANG"); }
    if (!r.ok) throw new GuiKhachError(`GUI_KHACH_HTTP_${r.status}`);
    const j = (await r.json().catch(() => null)) as { success?: unknown; id?: unknown; message_code?: unknown } | null;
    if (j?.success === true && typeof j.id === "string" && j.id) return j.id;
    const ma = sachMa(j?.message_code);
    throw new GuiKhachError(ma ? `GUI_KHACH_${ma}` : "GUI_KHACH_THAT_BAI");
  }

  return {
    /** Tin chữ. */
    gui: (conversationId: string, message: string): Promise<string> => guiTin(conversationId, { message }),
    /** Tin ảnh: các content_id lấy từ `taiLenAnh`, không kèm chữ (openapi: `message` và `content_ids` loại trừ nhau). */
    async guiAnh(conversationId: string, contentIds: readonly string[]): Promise<string> {
      if (!contentIds.length) throw new GuiKhachError("GUI_ANH_RONG");
      if (contentIds.length > TOI_DA_ANH_MOT_TIN) throw new GuiKhachError("GUI_ANH_QUA_30");
      return guiTin(conversationId, { content_ids: [...contentIds] });
    },
    /** Đẩy một ảnh lên page (multipart `file`) → content_id. Thử lại tối đa 2 lần khi 429 / mạng hỏng. */
    async taiLenAnh(tep: TepGui): Promise<string> {
      for (let lan = 0; ; lan += 1) {
        const form = new FormData();
        form.append("file", new Blob([tep.du], { type: tep.kieu }), tep.ten);
        const r = await gui(url("/upload_contents"), form).catch(() => null);
        if ((!r || r.status === 429) && lan < THU_LAI_ANH) { await nghi(500 * (lan + 1)); continue; }
        if (!r) throw new GuiKhachError("GUI_ANH_MANG");
        if (!r.ok) throw new GuiKhachError(`GUI_ANH_HTTP_${r.status}`);
        const j = (await r.json().catch(() => null)) as { success?: unknown; id?: unknown } | null;
        if (j?.success !== false && typeof j?.id === "string" && j.id) return j.id;
        throw new GuiKhachError("GUI_ANH_THAT_BAI");
      }
    },
  };
}
