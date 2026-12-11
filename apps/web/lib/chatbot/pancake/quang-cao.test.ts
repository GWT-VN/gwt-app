import { describe, expect, it } from "vitest";

import type { TinPancake } from "./doc.ts";
import { dongQuangCao, mangQuangCao, quangCaoTrongTin } from "./quang-cao.ts";

// Lỗi 2026-10-22: khách bấm quảng cáo máy lọc uống nhưng nháp không biết, trả lời theo cuộc chat lọc tổng cũ.
const NGAY = 86_400_000;
const MOC = Date.parse("2026-10-22T03:00:00Z");
const luc = (ms: number) => new Date(ms).toISOString();
const khach = (ms: number): TinPancake => ({ id: `k${ms}`, message: "giá?", inserted_at: luc(ms), from: { id: "c1" } });
const bam = (ms: number, a: Record<string, string>): TinPancake =>
  ({ id: `a${ms}`, message: "", inserted_at: luc(ms), from: { id: "c1" }, attachments: [{ type: "ad_click", ...a }] });

describe("quangCaoTrongTin — cú bấm quảng cáo trong tin đã GET (mới nhất trước)", () => {
  it("lấy cú bấm MỚI nhất ≤ mốc: ad_id (định dạng 2026) hoặc chữ bài (định dạng 2025)", () => {
    expect(quangCaoTrongTin([khach(MOC), bam(MOC - 60_000, { ad_id: "120200000000000001" }), bam(MOC - NGAY, { ad_id: "120200000000000002" })], MOC))
      .toEqual({ adId: "120200000000000001" });
    expect(quangCaoTrongTin([khach(MOC), bam(MOC - 60_000, { name: "Hệ thống lọc nước tổng   GE cho cả nhà" })], MOC))
      .toEqual({ baiViet: "Hệ thống lọc nước tổng GE cho cả nhà" });
  });
  it("không có / cũ hơn 7 ngày so với tin khách mới nhất / sau mốc → null; ad_id lạ bị bỏ", () => {
    expect(quangCaoTrongTin([khach(MOC)], MOC)).toBeNull();
    expect(quangCaoTrongTin([khach(MOC), bam(MOC - 8 * NGAY, { ad_id: "120200000000000001" })], MOC)).toBeNull();
    expect(quangCaoTrongTin([bam(MOC + 1000, { ad_id: "120200000000000001" }), khach(MOC)], MOC)).toBeNull();
    expect(quangCaoTrongTin([bam(MOC, { ad_id: "abc" })], MOC)).toEqual({});
  });
});

describe("mangQuangCao — luật theo tên quảng cáo, rồi tên chiến dịch (đã chốt 2026-10-22)", () => {
  it.each([
    ["260101-Engage-CTD50-Người dùng", undefined, { mang: "loc_uong", may: ["CTD50"] }],
    ["Mess_1.1_CTS10_Video", undefined, { mang: "loc_uong", may: ["CTS10"] }],
    ["260101-Engagement-WH-Lapdat", undefined, { mang: "loc_tong", may: [] }],
    ["260101-WH-Video nhà phố", undefined, { mang: "loc_tong", may: [] }],
    ["260101-Engage-WH15A-Chuyên gia", undefined, { mang: "loc_tong", may: [] }],
    ["260101-Lắp đặt lọc tổng", undefined, { mang: "loc_tong", may: [] }],
    ["Mess_1.1_video_NM - Bản sao", "251201-Mess-Wholehouse", { mang: "loc_tong", may: [] }],
    ["260101-Engage-CTS20-Người dùng-Loctong", undefined, { mang: "ca_hai", may: ["CTS20"] }],
    ["260101-Engagement-WH-CTS20 Video", undefined, { mang: "ca_hai", may: ["CTS20"] }],
  ])("%s / %s", (ten, chienDich, kq) => expect(mangQuangCao({ ten, chienDich })).toEqual(kq));
  it("không khớp gì (kể cả chữ bắt đầu bằng 'wh' như Whatsapp) → null", () => {
    expect(mangQuangCao({ ten: "260101-Whatsapp-Video", chienDich: "260101-Engage-Brand" })).toBeNull();
    expect(mangQuangCao({})).toBeNull();
  });
});

describe("dongQuangCao — dòng cho nháp + Bắp", () => {
  it("máy lọc uống kèm mã / lọc tổng / cả hai → báo mã máy / chưa rõ mảng / chỉ có chữ bài / không đọc được tên", () => {
    expect(dongQuangCao({ adId: "1", ten: "260101-Engage-CTD50-Người dùng" }))
      .toBe("Khách vừa nhắn từ quảng cáo: MÁY LỌC UỐNG CTD50 (tên quảng cáo «260101-Engage-CTD50-Người dùng»).");
    expect(dongQuangCao({ ten: "Mess_video", chienDich: "251201-Mess-Wholehouse" }))
      .toBe("Khách vừa nhắn từ quảng cáo: LỌC TỔNG (tên quảng cáo «Mess_video»).");
    // 2026-10-24 (chủ dự án): báo đúng mã máy trong tên quảng cáo, không hỏi lại khách quan tâm dòng nào
    expect(dongQuangCao({ ten: "260101-WH-CTS20" })).toBe("Khách vừa nhắn từ quảng cáo: MÁY LỌC UỐNG CTS20 (tên quảng cáo «260101-WH-CTS20») — "
      + "quảng cáo nhắc thêm lọc tổng: tin khách chung chung thì trả lời máy CTS20, khách hỏi lọc tổng thì trả lời lọc tổng.");
    expect(dongQuangCao({ ten: "260101-Brand" })).toBe("Khách vừa nhắn từ quảng cáo: «260101-Brand» — chưa rõ mảng.");
    expect(dongQuangCao({ baiViet: "Hệ thống lọc tổng GE" })).toBe("Khách vừa nhắn từ quảng cáo: bài «Hệ thống lọc tổng GE».");
    expect(dongQuangCao({ adId: "1" })).toBe("Khách vừa nhắn từ quảng cáo: không đọc được tên.");
  });
});
