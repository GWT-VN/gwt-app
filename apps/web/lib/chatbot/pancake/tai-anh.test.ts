import { describe, expect, it, vi } from "vitest";

import { taoTaiAnh, TRAN_ANH } from "./tai-anh.ts";

const URL_ANH = "https://content.pancake.vn/2-26/a/b/anh.jpg";
const tra = (body: BodyInit | null, h: Record<string, string>, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(body, { status, headers: h }));

describe("taoTaiAnh — tải ảnh khách (Zalo) để đăng lại, chỉ GET, chỉ CDN Pancake", () => {
  it("ảnh jpeg từ content.pancake.vn → tệp anh-<n>.jpg đủ byte", async () => {
    const f = tra(new Uint8Array([1, 2, 3]), { "content-type": "image/jpeg" });
    const t = await taoTaiAnh(f)(URL_ANH, 0);
    expect(t).toEqual({ ten: "anh-1.jpg", kieu: "image/jpeg", du: new Uint8Array([1, 2, 3]) });
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(URL_ANH);
    expect(init.method ?? "GET").toBe("GET");
  });

  it.each([
    ["không phải https", "http://content.pancake.vn/a.jpg"],
    ["tên miền lạ", "https://evil.example/a.jpg"],
    ["tên miền giả đuôi", "https://content.pancake.vn.evil.example/a.jpg"],
  ])("link %s → null, không gọi mạng", async (_ten, url) => {
    const f = tra(new Uint8Array([1]), { "content-type": "image/jpeg" });
    expect(await taoTaiAnh(f)(url, 0)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it.each([
    ["HTTP 404", tra(null, {}, 404)],
    ["không phải ảnh (PDF)", tra(new Uint8Array([1]), { "content-type": "application/pdf" })],
    ["khai quá trần", tra(new Uint8Array([1]), { "content-type": "image/png", "content-length": String(TRAN_ANH + 1) })],
    ["rỗng", tra(new Uint8Array([]), { "content-type": "image/png" })],
    ["mạng lỗi", vi.fn<typeof fetch>(async () => { throw new Error("ECONNRESET"); })],
  ])("%s → null (đăng bài không kèm ảnh đó)", async (_ten, f) => {
    expect(await taoTaiAnh(f)(URL_ANH, 1)).toBeNull();
  });

  it("png → đuôi .png; số thứ tự theo tham số", async () => {
    const t = await taoTaiAnh(tra(new Uint8Array([9]), { "content-type": "image/png; charset=binary" }))(URL_ANH, 2);
    expect(t?.ten).toBe("anh-3.png");
    expect(t?.kieu).toBe("image/png");
  });
});
