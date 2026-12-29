import { describe, expect, it } from "vitest";

import { boGiaLapThe, soTienTrong } from "./gia-the.ts";
import { NOI_DUNG_THE } from "./the-noi-dung.ts";
import { chonTin, coSoTaiKhoan, khoiThe, THE_TRA_LOI, theKem, tinCuaThe } from "./the-tra-loi.ts";

describe("thẻ trả lời nhanh bot được gửi (2026-11-30)", () => {
  it("mọi thẻ trong danh sách có nội dung sinh từ tệp xuất; số tin cho phép nằm trong thẻ", () => {
    for (const t of THE_TRA_LOI) {
      expect(NOI_DUNG_THE[t.ten]?.length, t.ten).toBeGreaterThan(0);
      for (const so of t.tin ?? []) expect(so, t.ten).toBeLessThanOrEqual(NOI_DUNG_THE[t.ten].length);
    }
  });
  it("tin ngoài danh sách `tin` là của NV (quà cũ CTD50KM tin 1, so sánh hãng khác brand tin 2–4)", () => {
    expect(tinCuaThe("CTD50KM", [1])[0].chiNv).toBe("tin dành cho nhân viên");
    expect(tinCuaThe("CTD50KM").filter((x) => !x.chiNv).map((x) => x.so)).toEqual([2]);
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
    expect(k).toContain("- GN610product: GỬI khi khách hỏi GN610 là máy gì");
    expect(k).toMatch(/- CTD50KM: [^\n]+\n {2}tin 2: «/);
    expect(k).not.toMatch(/- CTD50KM: [^\n]+\n {2}tin 1:/);
  });
  it("CTS20 không còn tặng GN610 (chị Trang 2026-12-29): CTS20KM còn đúng một tin, quà 14.900.000đ gồm bình gas + lõi + gói test", () => {
    const ds = tinCuaThe("CTS20KM");
    expect(ds.map((x) => [x.so, x.chiNv, x.anh.length])).toEqual([[1, null, 1]]);
    expect(soTienTrong(ds[0].chu).map((x) => x.dong)).toEqual([39950000, 33957500, 14900000, 3000000]);
    for (const mon of ["02 Bình gas", "02 Lõi lọc PCF", "01 Lõi NF", "Gói test nước", "voucher"]) expect(ds[0].chu).toContain(mon);
    for (const t of THE_TRA_LOI) for (const x of tinCuaThe(t.ten)) if (!x.chiNv) expect(/CTS ?20/i.test(x.chu) && /GN ?610/i.test(x.chu), t.ten).toBe(false);
  });
  it("luật gửi từng thẻ (anh Dũng 2026-12-07): thẻ KM cho giá / quà, thẻ giới thiệu cho tính năng — mỗi thẻ có dòng GỬI", () => {
    for (const t of THE_TRA_LOI) expect(t.khi, t.ten).toMatch(/GỬI/);
    const khi = (ten: string) => THE_TRA_LOI.find((t) => t.ten === ten)?.khi ?? "";
    for (const km of ["CTS20KM", "CTD50KM", "CTS10KM"]) {
      expect(khi(km), km).toMatch(/sau khi GWT hỏi máy nào để gửi giá \/ quà/);
      expect(khi(km), km).toMatch(/KHÔNG khi khách hỏi tính năng/);
    }
    for (const gt of ["CTS20", "CTD50", "CTS10info"]) expect(khi(gt), gt).toMatch(/KHÔNG khi khách đang hỏi giá/);
  });
  it("chỉ thẻ NV dùng nhiều (≥ 20 lượt / 90 ngày, anh Dũng 2026-12-07): thẻ dùng ít không có trong danh sách bot", () => {
    const ten = THE_TRA_LOI.map((t) => t.ten);
    for (const it of ["GMineral", "GN610KM", "nuocgieng", "brand", "USH10KM", "USH10", "gn620product", "productinfo", "sodolapdat"]) expect(ten).not.toContain(it);
    expect(ten).toEqual(expect.arrayContaining(["CTS20KM", "CTD50KM", "sosanhwh2", "CTS10KM", "CTS20", "CTD50", "hinhlapdat", "whproductinfo", "quatangPOU"]));
    expect(khoiThe()).not.toMatch(/- (?:brand|USH10KM):/);
  });
  it("thẻ học từ chị Trang (2026-12-08): catalogue, playlist lọc tổng, chi phí vận hành — baotri gửi chữ bot không số, tin 2 để NV", () => {
    expect(tinCuaThe("catalogue")[0].chu).toMatch(/heyzine\.com/);
    expect(tinCuaThe("loctongplaylist")[0].chu).toMatch(/youtube\.com\/playlist/);
    const bt = tinCuaThe("baotri");
    expect(bt.map((x) => [x.so, !x.chiNv])).toEqual([[1, true], [2, false]]);
    expect(soTienTrong(bt[0].chu)).toEqual([]); // số ước tính nằm trong ảnh bảng — kiểm giá không chặn
    expect(bt[0].anh).toHaveLength(1);
  });
  it("CTS10info tin 2 (giá nạp ga 600.000đ không có trong Masterdata) không cho bot gửi", () => {
    expect(tinCuaThe("CTS10info").map((x) => [x.so, !x.chiNv])).toEqual([[1, true], [2, false], [3, true]]);
  });
  it("boGiaLapThe: bỏ đoạn nhắc lại giá thẻ đã có, giữ đoạn quà (đo 2026-12-07 CTD50KM)", () => {
    const quà = "Tháng này mua CTD50 anh/chị được tặng combo quà trị giá 8.500.000đ, gồm:\n• 01 lõi CFNC";
    expect(boGiaLapThe(`Dạ anh/chị, tháng này CTD50 bên em đang giảm 15%, còn 16.957.500 đ ạ.\n\n${quà}`, "CTD50KM", [2])).toBe(quà);
    expect(boGiaLapThe(quà, "CTD50KM", [2])).toBe(quà);
    expect(boGiaLapThe("Giá 16.957.500đ ạ.", "CTD50", [1])).toBe("Giá 16.957.500đ ạ."); // thẻ không có số tiền → giữ nguyên
  });
  it("theKem: sau CTS20KM gửi kèm CTS20playlist như NV, trừ khi hội thoại đã có link playlist", () => {
    expect(theKem("CTS20KM", ["Xin giá"])).toBe("CTS20playlist");
    expect(theKem("CTS20KM", [NOI_DUNG_THE.CTS20playlist[0].chu])).toBeNull();
    expect(theKem("CTD50KM", [])).toBeNull();
    expect(tinCuaThe("CTS20playlist")[0].chu).toMatch(/youtube\.com\/playlist/);
  });
  it("coSoTaiKhoan: bắt số tài khoản / STK (cả chữ đậm)", () => {
    expect(coSoTaiKhoan("Chuyển khoản STK 0123")).toBe(true);
    expect(coSoTaiKhoan("𝐒𝐓𝐊: 0123")).toBe(true);
    expect(coSoTaiKhoan("Giá thay lõi 1.435.000đ")).toBe(false);
  });
});
