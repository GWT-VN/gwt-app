import { describe, expect, it } from "vitest";

import { chanSauSoan, chanTruocSoan, goiYTag, laCauMauLocTong, laTuVanLocTong } from "./cong.ts";

describe("tranLuot (đợt thử)", () => {
  it("mặc định 3 lượt; đặt tranLuot thì theo đó", () => {
    const o = { nhom: "hoi_gia" as const, gap: false, coAnh: false, nvTrong24h: false, daGuiHomNay: 0, tranNgay: 20, tinKhach: "giá" };
    expect(chanTruocSoan({ ...o, botLuotHomNay: 3 })).toBe("qua_3_luot");
    expect(chanTruocSoan({ ...o, botLuotHomNay: 3, tranLuot: 50 })).toBeNull();
  });
});
import { MUA_O_DAU, type KetQuaTra } from "./tu-tra.ts";

const tr = (extra: Partial<Parameters<typeof chanTruocSoan>[0]> = {}) => chanTruocSoan({
  nhom: "tu_van", gap: false, coAnh: false, nvTrong24h: false, botLuotHomNay: 0, daGuiHomNay: 0, tranNgay: 20, tinKhach: "máy nào hợp nhà 4 người", ...extra,
});
const sau = (extra: Partial<KetQuaTra> = {}) => chanSauSoan({
  traLoi: "Dạ em tư vấn anh/chị ạ.", canNv: false, khongTraLoi: false, lyDo: "", chanTuGui: [], xungHo: null, soCuoc: null, ...extra,
});

describe("chanTruocSoan (R3–R7)", () => {
  it("đủ điều kiện → null", () => expect(tr()).toBeNull());
  it("nhóm ngoài danh sách / null", () => {
    expect(tr({ nhom: "don_hang" })).toBe("nhom_don_hang");
    expect(tr({ nhom: "khieu_nai" })).toBe("nhom_khieu_nai");
    expect(tr({ nhom: null })).toBe("nhom_chua_phan_loai");
  });
  it.each([
    ["gap", { gap: true }], ["khach_gui_anh", { coAnh: true }], ["nv_dang_xu_ly", { nvTrong24h: true }],
    ["qua_3_luot", { botLuotHomNay: 3 }], ["qua_tran_ngay", { daGuiHomNay: 20 }],
  ] as const)("%s", (ly, extra) => expect(tr(extra)).toBe(ly));
  it("hỏi trả góp / mặc cả (hoi_gia) → chặn; hỏi quà, khuyến mãi → KHÔNG chặn (bot được báo quà)", () => {
    expect(tr({ nhom: "hoi_gia", tinKhach: "mua trả góp được không" })).toBe("hoi_tra_gop_giam_gia");
    expect(tr({ nhom: "hoi_gia", tinKhach: "có tặng quà gì không" })).toBeNull();
    expect(tr({ nhom: "hoi_gia", tinKhach: "CTS20 đang khuyến mãi giá bao nhiêu" })).toBeNull();
    expect(tr({ nhom: "tu_van", tinKhach: "mua trả góp được không" })).toBeNull(); // chỉ áp cho hoi_gia
  });
  it.each(["giá trên shopee bao nhiêu", "Shopee bán rẻ hơn à", "sopee có bán ko", "mua shoppe dc ko", "SHOPEE"])("%s → hoi_shopee (mọi nhóm)", (t) => {
    expect(tr({ nhom: "hoi_gia", tinKhach: t })).toBe("hoi_shopee");
    expect(tr({ nhom: "tu_van", tinKhach: t })).toBe("hoi_shopee");
  });
  it("chữ chứa 'shop' khác không bị bắt", () => expect(tr({ nhom: "tu_van", tinKhach: "shop ơi máy này lắp sao" })).toBeNull());
});

describe("biên + không dấu", () => {
  it.each(["mua tra gop duoc khong", "gia tot hon duoc ko", "re hon chut duoc ko"])("%s → hoi_tra_gop_giam_gia", (t) =>
    expect(tr({ nhom: "hoi_gia", tinKhach: t })).toBe("hoi_tra_gop_giam_gia"));
  it.each(["có loại nào rẻ hơn không", "co phuong an nao re hon khong", "bộ nào rẻ hơn ạ"])("%s → không chặn (hỏi phương án rẻ hơn)", (t) =>
    expect(tr({ nhom: "hoi_gia", tinKhach: t })).toBeNull());
  // anh Dũng 2026-12-08: khách hỏi chiết khấu → nhân viên, kể cả khi bộ phân loại ghi tu_van.
  it.each([["hoi_gia", "CTS20 có chiết khấu không em"], ["tu_van", "mua 2 máy chiet khau bao nhieu"], ["hoi_gia", "CHIẾT KHẤU".normalize("NFD")]])("%s · %s → chặn", (nhom, t) =>
    expect(tr({ nhom: nhom as "hoi_gia", tinKhach: t })).toBe("hoi_tra_gop_giam_gia"));
  it("rẻ hơn chút được không → chặn (mặc cả)", () => expect(tr({ nhom: "hoi_gia", tinKhach: "rẻ hơn chút được không" })).toBe("hoi_tra_gop_giam_gia"));
  it("co tang qua gi khong → không chặn", () => expect(tr({ nhom: "hoi_gia", tinKhach: "co tang qua gi khong" })).toBeNull());
  it("NFD có dấu vẫn chặn", () => expect(tr({ nhom: "hoi_gia", tinKhach: "mua trả góp được không".normalize("NFD") })).toBe("hoi_tra_gop_giam_gia"));
  it.each(["hôm qua em hỏi giá CTS20", "kỹ thuật qua nhà lúc nào"])("%s → không chặn", (t) =>
    expect(tr({ nhom: "hoi_gia", tinKhach: t })).toBeNull());
  it("botLuotHomNay 2 được, 3 chặn", () => {
    expect(tr({ botLuotHomNay: 2 })).toBeNull();
    expect(tr({ botLuotHomNay: 3 })).toBe("qua_3_luot");
  });
  it("trần ngày: tran-1 được, = tran chặn", () => {
    expect(tr({ daGuiHomNay: 19 })).toBeNull();
    expect(tr({ daGuiHomNay: 20 })).toBe("qua_tran_ngay");
  });
  it("đúng 6 đoạn được, 7 chặn", () => {
    const n = (k: number) => Array.from({ length: k }, (_, i) => `Đoạn ${i} ạ.`).join("\n\n");
    expect(sau({ traLoi: n(6) })).toBeNull();
    expect(sau({ traLoi: n(7) })).toBe("qua_6_doan");
  });
  it("trả lời NFD vẫn bắt trả góp", () => expect(sau({ traLoi: "Dạ có trả góp ạ.".normalize("NFD") })).toBe("tra_loi_nhac_tra_gop"));
});

describe("chanSauSoan", () => {
  it("sạch → null", () => expect(sau()).toBeNull());
  it("từng lý do", () => {
    expect(sau({ khongTraLoi: true })).toBe("khong_tra_loi");
    expect(sau({ canNv: true })).toBe("can_nv");
    expect(sau({ chanTuGui: ["so_khong_can_cu", "khac"] })).toBe("so_khong_can_cu");
    expect(sau({ traLoi: "  " })).toBe("rong");
    expect(sau({ traLoi: Array.from({ length: 7 }, (_, i) => `Đoạn ${i} ạ.`).join("\n\n") })).toBe("qua_6_doan");
  });
  it("khuyến mãi + quà đúng Masterdata không chặn; nhắc trả góp hay Shopee thì chặn", () => {
    expect(sau({ traLoi: "Dạ em báo giá: tháng này CTS20 khuyến mãi còn 33.957.500 đ ạ." })).toBeNull();
    expect(sau({ traLoi: "Dạ anh/chị mua sẽ được tặng 02 bình gas, lõi tặng dưới dạng voucher đổi lõi ạ." })).toBeNull();
    expect(sau({ traLoi: "Dạ bên em hỗ trợ trả góp 0% ạ." })).toBe("tra_loi_nhac_tra_gop");
    expect(sau({ traLoi: "Anh mua qua Facebook hoặc trên Shopee ạ." })).toBe("tra_loi_nhac_shopee");
    expect(sau({ traLoi: "Dạ CTS20 bên em còn hàng ạ." })).toBeNull();
  });
  it("câu MUA Ở ĐÂU đã duyệt (anh Dũng 2026-12-07) được nhắc Shopee Mall; câu Shopee khác vẫn chặn", () => {
    expect(sau({ traLoi: MUA_O_DAU })).toBeNull();
    expect(sau({ traLoi: MUA_O_DAU.replace("Dạ anh/chị", "Dạ chị") })).toBeNull();
    expect(sau({ traLoi: `${MUA_O_DAU}\n\nDạ CTS20 bên em còn hàng ạ.` })).toBeNull();
    expect(sau({ traLoi: `${MUA_O_DAU} Trên Shopee đang có voucher ạ.` })).toBe("tra_loi_nhac_shopee");
    expect(sau({ traLoi: "Dạ anh/chị mua qua Shopee Mall cũng được ạ." })).toBe("tra_loi_nhac_shopee");
  });
});

// anh Dũng 2026-12-08: tag gợi ý (demo, chưa gắn thật) theo cách NV gắn trên page Lọc tổng — POE = lọc tổng, POU = máy lọc uống.
describe("goiYTag", () => {
  it.each([
    [{ maMay: "WH15A", tinKhach: "giá bao nhiêu" }, "POE - Tư vấn"],
    [{ maMay: null, tinKhach: "tư vấn lọc tổng cho nhà 4 người" }, "POE - Tư vấn"],
    [{ maMay: null, tinKhach: "giá?", quangCao: { ten: "Lọc tổng đầu nguồn WH30A" } }, "POE - Tư vấn"],
    [{ maMay: "CTS20", tinKhach: "CTS20 giá bao nhiêu?" }, "POU - Tư vấn"],
    [{ maMay: null, tinKhach: "máy ctd50 có nóng không" }, "POU - Tư vấn"],
    [{ maMay: null, tinKhach: "alo" }, null],
  ])("%o → %s", (o, tag) => expect(goiYTag(o)).toBe(tag));
});

describe("laCauMauLocTong — chỉ câu hỏi mẫu của quảng cáo mới gửi thẻ cố định (anh Dũng 11/12)", () => {
  it("câu mẫu tư vấn lọc tổng (kèm 'Liên hệ hotline' cũng được) → true; khách tự gõ, kể cả nhắc lọc tổng → false", () => {
    expect(laCauMauLocTong("Tư vấn tôi hệ thống lọc tổng?")).toBe(true);
    expect(laCauMauLocTong("tư vấn tôi hệ thống lọc tổng\nLiên hệ hotline")).toBe(true);
    expect(laCauMauLocTong("Liên hệ hotline")).toBe(false);
    expect(laCauMauLocTong("lọc tổng có uống được không")).toBe(false);
    expect(laCauMauLocTong("Tư vấn tôi hệ thống lọc tổng?\nnhà 5 người")).toBe(false);
    expect(laCauMauLocTong("Giá hệ thống lọc tổng GE là bao nhiêu?")).toBe(false); // hỏi giá: bot báo giá (2026-11-30)
  });
});

describe("laTuVanLocTong — tư vấn lọc tổng: bot xin SĐT, báo NV (2026-11-30)", () => {
  const tv = (tinKhach: string, o: Partial<Parameters<typeof laTuVanLocTong>[0]> = {}) => laTuVanLocTong({ nhom: "tu_van", tinKhach, ...o });
  it("tin khách nhắc lọc tổng / WH / đầu nguồn (có dấu hay không)", () => {
    expect(tv("Tư vấn tôi hệ thống lọc tổng?")).toBe(true);
    expect(tv("tu van loc tong giup em")).toBe(true);
    expect(tv("WH15A hợp nhà em không")).toBe(true);
    expect(tv("cần lọc đầu nguồn cho nhà 3 tầng")).toBe(true);
  });
  it("khách bấm quảng cáo lọc tổng → tính; quảng cáo cả hai (WH-CTS20) hay máy lọc uống → không", () => {
    expect(tv("Nhà mình 5 người", { quangCao: { ten: "260402-Engagement-WH-Lapdat" } })).toBe(true);
    expect(tv("Nhà mình 5 người", { quangCao: { ten: "261005-Engagement-WH-CTS20 Dino" } })).toBe(false);
    expect(tv("Nhà mình 5 người", { quangCao: { ten: "260828-Engage-CTD50-Người dùng" } })).toBe(false);
  });
  it("hỏi GIÁ lọc tổng vẫn để bot báo giá; tư vấn máy lọc uống không tính", () => {
    expect(tv("Giá hệ thống lọc tổng GE là bao nhiêu?", { nhom: "hoi_gia" })).toBe(false);
    expect(tv("máy nào hợp nhà 4 người")).toBe(false);
  });
});
