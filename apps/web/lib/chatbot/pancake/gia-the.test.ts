// chép từ GWT-ERP tests/chatbot/pancake-gia-the.test.ts @4996009
import { describe, expect, it } from "vitest";

import type { SoLieuMay } from "./cong-cu/masterdata.ts";
import { giaLech, soTienTrong, tapGia, tapGiaDayDu } from "./gia-the.ts";

// Spec 2026-10-26 gửi thẻ §4.1: tin thẻ có giá chỉ được bot gửi khi MỌI số tiền trong chữ bằng đúng một giá Masterdata.
describe("kiểm giá chữ thẻ", () => {
  it("soTienTrong: đọc các kiểu viết tiền; không lấy %, thông số, số tháng", () => {
    expect(soTienTrong("giá 𝟑𝟗.𝟗𝟓𝟎.𝟎𝟎𝟎 đ")).toEqual([{ chu: "39.950.000 đ", dong: 39950000 }]);
    expect(soTienTrong("39,950,000").map((x) => x.dong)).toEqual([39950000]);
    expect(soTienTrong("Bộ GE 30A — 250 triệu").map((x) => x.dong)).toEqual([250000000]);
    expect(soTienTrong("quà 2,4 triệu").map((x) => x.dong)).toEqual([2400000]);
    expect(soTienTrong("phí 500.000 VNĐ").map((x) => x.dong)).toEqual([500000]);
    expect(soTienTrong("Diệt 99,9% vi khuẩn, 5g/L, 24 tháng, 360g, 400 x 280 mm, cao 1.715 mm, 5 trong 1, 500 đã")).toEqual([]);
  });
  it("giaLech: số khớp tập thì rỗng; giá làm tròn (250 triệu ≠ 249.950.000) là lệch", () => {
    expect(giaLech("còn 33.957.500 đ (niêm yết 39.950.000 đ)", new Set([33957500, 39950000]))).toEqual([]);
    expect(giaLech("Bộ GE 30A — 250 triệu", new Set([249950000]))).toEqual(["250 triệu"]);
  });
  it("tapGia: giá máy, giá lõi, giá sau KM, trị giá quà, số tiền trong mô tả quà; bỏ null", () => {
    const may: SoLieuMay = {
      ten: "CTS20", maNoiBo: ["CTS20"], baoHanh: null,
      gia: [{ ten: "CTS20", dong: 39950000 }],
      loi: [{ tenLoi: "NF", chuKy: "24 tháng", gia: 5000000 }, { tenLoi: "GTEP", chuKy: "", gia: null }],
      khuyenMai: {
        kenh: null, giamPct: 15, giaSauKm: 33957500, quaGiaTri: 14900000, quaMoTa: "02 bình gas trị giá 2.400.000 VNĐ",
        tongGiaTri: 14900000, pctSaving: null, dieuKien: "",
      },
    };
    expect([...tapGia([may, null])].sort((a, b) => a - b)).toEqual([2400000, 5000000, 14900000, 33957500, 39950000]);
  });
});

// Các lỗ nhỏ đã hoãn từ đợt A (review 2026-10-26) — vá trước khi bot được tự gửi thẻ.
describe("kiểm giá chữ thẻ — vá đợt A", () => {
  it("soTienTrong đọc thêm: 500k, 1tr2, 500 nghìn / ngàn, ₫, 850.000/lõi, nhóm nghìn cách bằng khoảng trắng có đơn vị", () => {
    expect(soTienTrong("phí 500k").map((x) => x.dong)).toEqual([500000]);
    expect(soTienTrong("chỉ 1tr2 thôi").map((x) => x.dong)).toEqual([1200000]);
    expect(soTienTrong("còn 1tr25").map((x) => x.dong)).toEqual([1250000]);
    expect(soTienTrong("500 nghìn, 300 ngàn").map((x) => x.dong)).toEqual([500000, 300000]);
    expect(soTienTrong("39.950.000₫").map((x) => x.dong)).toEqual([39950000]);
    expect(soTienTrong("lõi 850.000/lõi").map((x) => x.dong)).toEqual([850000]);
    expect(soTienTrong("giá 30 950 000đ").map((x) => x.dong)).toEqual([30950000]);
  });
  it("soTienTrong KHÔNG nhận nhầm: đồng hồ, SĐT (kể cả +84), số cách khoảng trắng không đơn vị, 5km, lít/lõi", () => {
    for (const s of [
      "lắp 2 đồng hồ đo nước", "gọi 0912.345.678", "+84 912.345.678", "(+84) 912.345.678", "mã 30 950 000", "cách 5km", "lọc 4.000 lít/lõi",
    ]) expect(soTienTrong(s)).toEqual([]);
  });
  it("tapGiaDayDu: máy đang bán nào không đọc được giá → ném GIA_DANH_MUC_THIEU (báo «không đọc được giá», không thành «giá lệch»)", () => {
    const co = (ma: string, dong: number): SoLieuMay => ({ ten: ma, maNoiBo: [ma], baoHanh: null, gia: [{ ten: ma, dong }], loi: [], khuyenMai: null });
    expect([...tapGiaDayDu([["CTS20", co("CTS20", 39950000)], ["B04", null]])]).toEqual([39950000]); // B04 ngừng bán: được thiếu
    expect(() => tapGiaDayDu([["CTS20", co("CTS20", 39950000)], ["CTS10", null]])).toThrow("GIA_DANH_MUC_THIEU");
    expect(() => tapGiaDayDu([["CTS20", { ...co("CTS20", 1), gia: [] }]])).toThrow("GIA_DANH_MUC_THIEU");
  });
});
