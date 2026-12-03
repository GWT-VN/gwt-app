import { describe, expect, it } from "vitest";

import { NOI_DUNG_THE } from "./the-noi-dung.ts";
import { chonTin, coSoTaiKhoan, khoiThe, THE_TRA_LOI, tinCuaThe } from "./the-tra-loi.ts";

describe("thẻ trả lời nhanh bot được gửi (2026-11-30)", () => {
  it("mọi thẻ trong danh sách có nội dung sinh từ tệp xuất; số tin cho phép nằm trong thẻ", () => {
    for (const t of THE_TRA_LOI) {
      expect(NOI_DUNG_THE[t.ten]?.length, t.ten).toBeGreaterThan(0);
      for (const so of t.tin ?? []) expect(so, t.ten).toBeLessThanOrEqual(NOI_DUNG_THE[t.ten].length);
    }
  });
  it("tin ngoài danh sách `tin` là của NV (quà cũ CTS20KM tin 1, CTD50KM tin 1, so sánh hãng khác brand tin 2–4)", () => {
    expect(tinCuaThe("CTS20KM").map((x) => [x.so, x.chiNv])).toEqual([[1, "tin dành cho nhân viên"], [2, "tin dành cho nhân viên"], [3, null]]);
    expect(tinCuaThe("CTD50KM", [1])[0].chiNv).toBe("tin dành cho nhân viên");
    expect(tinCuaThe("brand").filter((x) => !x.chiNv).map((x) => x.so)).toEqual([1]);
    expect(tinCuaThe("whproductinfo").every((x) => !x.chiNv)).toBe(true);
  });
  it("chonTin: thẻ một tin luôn [1]; nhiều tin cần đúng một số hợp lệ", () => {
    expect(chonTin("GN610product", 0)).toEqual([1]);
    expect(chonTin("whproductinfo", 3)).toEqual([3]);
    expect(chonTin("whproductinfo", [1, 3])).toBeNull();
    expect(chonTin("whproductinfo", 9)).toBeNull();
  });
  it("khoiThe: liệt kê tên + lúc dùng + tin bot được chọn (không lộ tin của NV)", () => {
    const k = khoiThe();
    expect(k).toContain("- GN610product: khách hỏi GN610 là máy gì");
    expect(k).toMatch(/- CTS20KM: [^\n]+\n {2}tin 3: «/);
    expect(k).not.toMatch(/- CTS20KM: [^\n]+\n {2}tin 1:/);
  });
  it("coSoTaiKhoan: bắt số tài khoản / STK (cả chữ đậm)", () => {
    expect(coSoTaiKhoan("Chuyển khoản STK 0123")).toBe(true);
    expect(coSoTaiKhoan("𝐒𝐓𝐊: 0123")).toBe(true);
    expect(coSoTaiKhoan("Giá thay lõi 1.435.000đ")).toBe(false);
  });
});
