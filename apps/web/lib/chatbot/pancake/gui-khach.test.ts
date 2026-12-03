// chép từ GWT-ERP tests/chatbot/pancake-gui-khach.test.ts @4996009 (đủ ca ảnh)
import { describe, expect, it, vi } from "vitest";

import { GuiKhachError, taoGuiKhach } from "./gui-khach.ts";

const traVe = (status: number, body: unknown) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

describe("taoGuiKhach — cửa DUY NHẤT gửi tin cho khách qua Pancake", () => {
  it("POST v1 …/conversations/<id>/messages, body { action: reply_inbox, message }, token ở query; trả id tin", async () => {
    const f = traVe(200, { success: true, id: "m_1" });
    expect(await taoGuiKhach("435158503014641", "tok/en", f).gui("c 1", "Dạ ạ")).toBe("m_1");
    const [url, init] = f.mock.calls[0];
    const u = new URL(String(url));
    expect(u.origin + u.pathname).toBe("https://pages.fm/api/public_api/v1/pages/435158503014641/conversations/c%201/messages");
    expect(u.searchParams.get("page_access_token")).toBe("tok/en");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ action: "reply_inbox", message: "Dạ ạ" });
  });
  it("HTTP 200 mà success false → ném mã có message_code (Pancake: 200 chưa chắc đã gửi)", async () => {
    await expect(taoGuiKhach("p", "t", traVe(200, { success: false, message_code: "out_of_window" })).gui("c", "x"))
      .rejects.toThrow("GUI_KHACH_out_of_window");
  });
  it("HTTP lỗi → GUI_KHACH_HTTP_<mã>; mạng hỏng → GUI_KHACH_MANG; mã lạ được làm sạch, ≤ 64 ký tự", async () => {
    await expect(taoGuiKhach("p", "t", traVe(429, {})).gui("c", "x")).rejects.toThrow("GUI_KHACH_HTTP_429");
    await expect(taoGuiKhach("p", "t", vi.fn<typeof fetch>(async () => { throw new Error("x"); })).gui("c", "x")).rejects.toThrow("GUI_KHACH_MANG");
    const e = await taoGuiKhach("p", "t", traVe(200, { success: false, message_code: `bad code-${"x".repeat(90)}` })).gui("c", "x").catch((x: Error) => x);
    expect((e as Error).message).toMatch(/^GUI_KHACH_[A-Za-z0-9_]+$/);
    expect((e as Error).message.length).toBeLessThanOrEqual(64);
  });
});

describe("taoGuiKhach — không thử lại", () => {
  it("lỗi mạng / 429 / success:false: fetch giả chỉ được gọi đúng 1 lần, lỗi là GuiKhachError có code", async () => {
    for (const f of [vi.fn<typeof fetch>(async () => { throw new Error("x"); }), traVe(429, {}), traVe(200, { success: false, message_code: "X" })]) {
      const e = await taoGuiKhach("p", "t", f).gui("c", "x").catch((x) => x);
      expect(e).toBeInstanceOf(GuiKhachError);
      expect(e.code).toBe(e.message);
      expect(f).toHaveBeenCalledTimes(1);
    }
    await expect(taoGuiKhach("p", "t", traVe(200, { success: false, message_code: "X" })).gui("c", "x")).rejects.toThrow("GUI_KHACH_X");
  });
});

describe("taoGuiKhach — ảnh", () => {
  const TEP = { ten: "anh-1.jpg", kieu: "image/jpeg", du: new Uint8Array([1, 2]) };
  const nghi = vi.fn(async () => undefined);
  it("taiLenAnh: POST …/upload_contents, multipart `file`, token ở query; trả id", async () => {
    const f = traVe(200, { id: "ct_1", attachment_type: "PHOTO", success: true });
    expect(await taoGuiKhach("435158503014641", "tok", f, nghi).taiLenAnh(TEP)).toBe("ct_1");
    const [url, init] = f.mock.calls[0];
    const u = new URL(String(url));
    expect(u.origin + u.pathname).toBe("https://pages.fm/api/public_api/v1/pages/435158503014641/upload_contents");
    expect(u.searchParams.get("page_access_token")).toBe("tok");
    expect(init?.method).toBe("POST");
    expect((init?.body as FormData).get("file")).toBeInstanceOf(Blob);
  });
  it("taiLenAnh: 429 hai lần rồi được → thử lại (3 lần gọi); 429 ba lần / mạng hỏng ba lần → mã lỗi", async () => {
    const lan = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 429 })).mockResolvedValueOnce(new Response("{}", { status: 429 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "ct_2", success: true }), { status: 200 }));
    expect(await taoGuiKhach("p", "t", lan, nghi).taiLenAnh(TEP)).toBe("ct_2");
    expect(lan).toHaveBeenCalledTimes(3);
    await expect(taoGuiKhach("p", "t", vi.fn<typeof fetch>(async () => new Response("{}", { status: 429 })), nghi).taiLenAnh(TEP)).rejects.toThrow("GUI_ANH_HTTP_429");
    await expect(taoGuiKhach("p", "t", vi.fn<typeof fetch>(async () => { throw new Error("x"); }), nghi).taiLenAnh(TEP)).rejects.toThrow("GUI_ANH_MANG");
    await expect(taoGuiKhach("p", "t", traVe(200, { success: false }), nghi).taiLenAnh(TEP)).rejects.toThrow("GUI_ANH_THAT_BAI");
  });
  it("guiAnh: reply_inbox với content_ids, không có message; > 30 mã → lỗi, không gọi mạng; 429 → ném ngay, không thử lại", async () => {
    const f = traVe(200, { success: true, id: "m_9" });
    expect(await taoGuiKhach("p", "t", f, nghi).guiAnh("c1", ["a", "b"])).toBe("m_9");
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({ action: "reply_inbox", content_ids: ["a", "b"] });
    const khong = traVe(200, {});
    await expect(taoGuiKhach("p", "t", khong, nghi).guiAnh("c1", Array.from({ length: 31 }, (_, i) => `x${i}`))).rejects.toThrow("GUI_ANH_QUA_30");
    expect(khong).not.toHaveBeenCalled();
    await expect(taoGuiKhach("p", "t", traVe(200, { success: false, message_code: "out_of_window" }), nghi).guiAnh("c", ["a"])).rejects.toThrow("GUI_KHACH_out_of_window");
    const bon29 = traVe(429, {});
    await expect(taoGuiKhach("p", "t", bon29, nghi).guiAnh("c", ["a"])).rejects.toThrow("GUI_KHACH_HTTP_429");
    expect(bon29).toHaveBeenCalledTimes(1);
  });
});
