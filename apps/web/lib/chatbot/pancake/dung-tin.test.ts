// tachDoan / inDamUnicode / tenGoi chép từ GWT-ERP tests/chatbot/pancake-tu-gui.test.ts + pancake-bubble.test.ts @c2f3719
import { describe, expect, it } from "vitest";

import type { TinPancake } from "./doc.ts";
import { chiaNhom, dungTinGui, inDamUnicode, kieuMo, tachDoan, tenGoi, type KieuMo } from "./dung-tin.ts";
import { DAU_BOT } from "./loc.ts";
import type { SoCuoc } from "./so-cuoc.ts";

const HL = "1900 1234";
const o = (kieu: KieuMo, extra: Partial<Parameters<typeof dungTinGui>[1]> = {}) =>
  ({ kieu, xungHo: { goi: "anh", xung: "em" } as const, ten: "Hùng", hotline: HL, hoiSo: false, ...extra });
const b = (s: string) => `${s}${DAU_BOT}`;

describe("tachDoan / inDamUnicode / tenGoi (chép từ ERP)", () => {
  it("giữ ranh giới đoạn, tiêu đề kết ':' đi liền phần dưới", () => {
    expect(tachDoan("1\n\n2\n\n3\n\n4\n\n5\n\n6\n\n7")).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(tachDoan("Dạ, em gửi ạ.\n\n**Giá:**\n\n• **CTS10:** <a>\n• **CTS20:** <b>\n\n**Bảo hành:**\n• **1 năm:** x."))
      .toEqual(["Dạ, em gửi ạ.", "**Giá:**\n• **CTS10:** <a>\n• **CTS20:** <b>", "**Bảo hành:**\n• **1 năm:** x."]);
    expect(tachDoan(" A ạ \n \n\n\t\nB ạ\r\n\r\nC ạ ")).toEqual(["A ạ", "B ạ", "C ạ"]);
  });
  it("inDamUnicode", () => {
    expect(inDamUnicode("**CTS10:** 26.307.500đ")).toBe("𝐂𝐓𝐒𝟏𝟎: 26.307.500đ");
    expect(inDamUnicode("**1 năm:** toàn bộ")).toBe("𝟏 𝐧𝐚̆𝐦: toàn bộ");
    expect(inDamUnicode("**Đổi**")).toBe("Đ𝐨̂̉𝐢");
    expect(inDamUnicode("lẻ ** một dấu")).toBe("lẻ  một dấu");
  });
  it.each([
    ["Minh Anh", "Minh Anh"], ["  Kim   Ngân 🌸 ", "Kim Ngân"], ["𝐓𝐫𝐚𝐧𝐠", "Trang"],
    ["🌸🌸", null], ["Shop 0912 345 678", null], ["fb.com/@abc", null], ["A".repeat(31), null], [null, null], ["", null],
  ])("tenGoi(%o) → %o", (vao, ra) => expect(tenGoi(vao)).toBe(ra));
});

describe("dungTinGui", () => {
  const GPT = "Dạ, máy CTS20 bên em giá 12.990.000đ ạ.";
  it("gioi_thieu: chào + giới thiệu + câu GPT giữ 'Dạ' + hotline cuối", () => {
    expect(dungTinGui(GPT, o("gioi_thieu"))).toEqual([
      b("Chào anh Hùng! Em là trợ lý ảo của máy lọc nước GE ạ."),
      b("Dạ, máy CTS20 bên em giá 12.990.000đ ạ."),
      b("Nếu cần hỗ trợ nhanh hơn anh có thể gọi hotline 1900 1234 ạ."),
    ]);
  });
  it("xưng cháu / gọi cô; hoiSo → xin SĐT; đã có hotline trong câu trả lời → không thêm", () => {
    const r = dungTinGui("Giá ạ.", o("gioi_thieu", { xungHo: { goi: "cô", xung: "chau" }, ten: "Lan", hoiSo: true }));
    expect(r.slice(0, 2)).toEqual([b("Chào cô Lan! Cháu là trợ lý ảo của máy lọc nước GE ạ."), b("Giá ạ.")]);
    expect(r[2]).toBe(b("Cô có thể để lại SĐT để chuyên gia bên em gọi lại tư vấn thêm và báo giá sớm nhất ạ."));
    expect(dungTinGui("Hotline 1900 1234 ạ.", o("gioi_thieu"))).toHaveLength(2);
  });
  it("tên có số/emoji hoặc xungHo null → chào không tên, anh/chị, xưng em", () => {
    expect(dungTinGui("Giá ạ.", o("gioi_thieu", { xungHo: null, ten: null }))[0])
      .toBe(b("Chào anh/chị! Em là trợ lý ảo của máy lọc nước GE ạ."));
    expect(dungTinGui("Giá ạ.", o("da", { xungHo: null, ten: null }))[0]).toBe(b("Dạ anh/chị, giá ạ."));
  });
  it("chao: không giới thiệu, không hotline", () => {
    expect(dungTinGui("Máy còn hàng ạ.", o("chao", { xungHo: { goi: "chị", xung: "em" }, ten: "Mai" })))
      .toEqual([b("Chào chị Mai!"), b("Máy còn hàng ạ.")]); // câu chào tách riêng (anh Dũng 2026-12-11)
  });
  it("da: bỏ 'Dạ' của GPT, hạ chữ đầu từ thường, giữ mã máy", () => {
    expect(dungTinGui("Dạ, Lõi CFNC thay sau 12 tháng ạ.", o("da"))).toEqual([b("Dạ anh Hùng, lõi CFNC thay sau 12 tháng ạ.")]);
    expect(dungTinGui("Dạ CTS20 giá 1đ ạ.", o("da"))).toEqual([b("Dạ anh Hùng, CTS20 giá 1đ ạ.")]);
    expect(dungTinGui("Lõi CFNC thay sau 12 tháng ạ.", o("da"))[0]).toBe(b("Dạ anh Hùng, lõi CFNC thay sau 12 tháng ạ."));
  });
  it("thêm 'ạ' trước dấu cuối, hoặc ' ạ.' khi không dấu; chỉ mỗi tin", () => {
    expect(dungTinGui("Giá CTS20 là 12.990.000đ", o("da"))[0]).toBe(b("Dạ anh Hùng, giá CTS20 là 12.990.000đ ạ."));
    expect(dungTinGui("Giá rẻ.\n\nCó không?", o("da"))).toEqual([b("Dạ anh Hùng, giá rẻ ạ."), b("Có không ạ?")]);
  });
  it('"ạ" phải là từ riêng: "lạ" chưa tính', () => {
    expect(dungTinGui("Nước có mùi lạ.", o("da"))[0]).toBe(b("Dạ anh Hùng, nước có mùi lạ ạ."));
  });
  it("không còn nội dung (chỉ 'Dạ.' hoặc chỉ lời chào) → []", () => {
    expect(dungTinGui("Dạ.", o("da"))).toEqual([]);
    expect(dungTinGui("Chào anh!", o("chao"))).toEqual([]);
    expect(dungTinGui("Dạ, chào anh Hùng ạ.", o("gioi_thieu"))).toEqual([]);
    expect(dungTinGui("Chào anh!\n\nGiá 1đ ạ.", o("chao"))).toEqual([b("Chào anh Hùng!"), b("Giá 1đ ạ.")]);
    expect(dungTinGui("Dạ.\n\nGiá 1đ ạ.", o("da"))).toEqual([b("Dạ anh Hùng, giá 1đ ạ.")]);
  });
  it("câu chào GPT lỡ viết ở đầu bị bỏ — không hai câu chào", () => {
    expect(dungTinGui("Chào anh! Dạ, giá 1đ ạ.", o("chao"))).toEqual([b("Chào anh Hùng!"), b("Dạ, giá 1đ ạ.")]);
    expect(dungTinGui("Chào anh! Dạ, giá 1đ ạ.", o("da"))[0]).toBe(b("Dạ anh Hùng, giá 1đ ạ."));
  });
  it("in đậm Unicode, dòng cuối là bullet không thêm 'ạ', tiêu đề liền bullet, mọi tin kết U+2063", () => {
    const r = dungTinGui("Dạ, em gửi ạ.\n\n**Giá:**\n• **CTS10:** 1đ", o("da"));
    expect(r[1]).toBe(b("𝐆𝐢𝐚́:\n• 𝐂𝐓𝐒𝟏𝟎: 1đ"));
    expect(r.every((s) => s.endsWith(DAU_BOT))).toBe(true);
  });
});

describe("kieuMo", () => {
  const SO: SoCuoc = { nhu_cau: "x", da_xong: [], con_mo: [] };
  const NOW = new Date("2026-11-25T10:00:00Z");
  const t = (iso: string, message: string, from: TinPancake["from"]): TinPancake => ({ id: iso, message, inserted_at: iso, from });
  const bot = (iso: string) => t(iso, `Chào anh! Em là trợ lý ảo của máy lọc nước GE ạ.${DAU_BOT}`, { id: "P" });
  const khach = t("2026-11-25T09:59:00Z", "giá?", { id: "k1" });
  it("chưa có câu giới thiệu / sổ null → gioi_thieu", () => {
    expect(kieuMo([khach], NOW, SO)).toBe("gioi_thieu");
    expect(kieuMo([khach, bot("2026-11-25T09:00:00Z")], NOW, null)).toBe("gioi_thieu");
  });
  it("tin bot/NV gần nhất > 6 giờ → chao; ≤ 6 giờ → da", () => {
    expect(kieuMo([khach, bot("2026-11-25T03:00:00Z")], NOW, SO)).toBe("chao");
    expect(kieuMo([khach, bot("2026-11-25T05:00:00Z")], NOW, SO)).toBe("da");
    expect(kieuMo([khach, t("2026-11-25T09:00:00Z", "dạ", { id: "P", admin_id: "nv1" }), bot("2026-11-25T01:00:00Z")], NOW, SO)).toBe("da");
  });
});

describe("dungTinGui: cuoi — câu chốt theo lượt (anh Dũng 11/12)", () => {
  it("cuoi=false: lượt giới thiệu cũng không thêm câu chốt; cuoi=true: lượt 'Dạ' vẫn thêm lời xin SĐT", () => {
    expect(dungTinGui("Dạ, em gửi giá ạ.", o("gioi_thieu", { hoiSo: false, cuoi: false })).join("\n")).not.toMatch(/hotline|SĐT/);
    expect(dungTinGui("Dạ, em gửi giá ạ.", o("da", { hoiSo: true, cuoi: true })).at(-1)).toContain("Anh có thể để lại SĐT");
    expect(dungTinGui("Dạ, em gửi giá ạ.", o("da", { hoiSo: true })).join("\n")).not.toContain("SĐT"); // mặc định: chỉ lượt giới thiệu
  });
});

describe("dungTinGui: gọi theo tên, một lời mời SĐT, bullet", () => {
  it("câu mẫu: Chào anh Hùng! + giới thiệu + Dạ, …", () => {
    // anh Dũng 2026-12-03 (xem trên điện thoại): câu giới thiệu là một tin riêng.
    expect(dungTinGui("Dạ, em gửi giá ạ.", o("gioi_thieu", { hoiSo: false })).slice(0, 2)).toEqual([b("Chào anh Hùng! Em là trợ lý ảo của máy lọc nước GE ạ."), b("Dạ, em gửi giá ạ.")]);
  });
  it("không rõ giới + có tên gọi → 'Chào anh/chị Hùng!'; không tên → 'Chào anh/chị!'", () => {
    expect(dungTinGui("Giá ạ.", o("chao", { xungHo: null, ten: null }))[0]).toBe(b("Chào anh/chị!"));
  });
  it("GPT đã mời SĐT + có CAU_HO_TRO → chỉ còn một lời mời", () => {
    const r = dungTinGui("Dạ, em gửi giá ạ.\n\nAnh/chị cần tư vấn thêm về sản phẩm có thể để lại SĐT để được chuyên gia liên hệ hỗ trợ ạ.", o("gioi_thieu", { hoiSo: true }));
    expect(r).toHaveLength(3);
    expect(r.join(" ").match(/để lại SĐT/g)).toHaveLength(1);
    expect(r[2]).toBe(b("Anh có thể để lại SĐT để chuyên gia bên em gọi lại tư vấn thêm và báo giá sớm nhất ạ.")); // anh Dũng 09/12: không kèm hotline
    const r2 = dungTinGui("Giá 1đ ạ. Anh cần tư vấn thêm về sản phẩm có thể để lại SĐT để được chuyên gia liên hệ hỗ trợ ạ.", o("gioi_thieu", { hoiSo: true }));
    expect(r2.join(" ").match(/để lại SĐT/g)).toHaveLength(1);
  });
  it("dòng cuối là bullet → không thêm 'ạ'; câu thường vẫn có 'ạ'", () => {
    const r = dungTinGui("Dạ, em gửi giá ạ:\n• **A:** 1đ\n• **B:** 2đ", o("da"));
    expect(r[0]).not.toMatch(/ạ\.?\u2063$/);
    expect(r[0].endsWith(`2đ${DAU_BOT}`)).toBe(true);
    expect(dungTinGui("Giá 1đ", o("da"))[0]).toBe(b("Dạ anh Hùng, giá 1đ ạ."));
  });
  it("không dòng trống trong một cụm (2026-12-07): câu dẫn liền bullet đầu, kể cả khi model viết dòng trống", () => {
    const t = dungTinGui("Em gửi giá ạ:\n• A: 1đ\n• B: 2đ", o("chao"))[1];
    expect(t).toBe(b("Em gửi giá ạ:\n• A: 1đ\n• B: 2đ"));
    expect(dungTinGui("Em gửi giá ạ:\n\n• A: 1đ\n• B: 2đ", o("chao"))[1]).toBe(t);
  });
  it("xưng hô rõ → đổi 'anh/chị' còn sót; anh/chị thì giữ nguyên", () => {
    const r = dungTinGui("Em gửi anh/chị giá ạ.\n\nAnh/chị cho em xin tên ạ.", o("da"));
    expect(r).toEqual([b("Dạ anh Hùng, em gửi anh giá ạ."), b("Anh cho em xin tên ạ.")]);
    expect(dungTinGui("Em gửi anh/chị giá ạ.", o("da", { xungHo: null, ten: null }))[0]).toBe(b("Dạ anh/chị, em gửi anh/chị giá ạ."));
  });
});

describe("dungTinGui: không tách bubble (chị Trang 2026-12-11) — mỗi đoạn một phần tử, gopChu gom thành một tin", () => {
  it("dòng máy không tách riêng: câu dẫn + các máy là một đoạn", () => {
    const r = dungTinGui("Dạ, máy để bàn bên em tháng này có giá như sau ạ:\n• CTS10: 1đ\n• **CTS20:** 2đ\n• CTD50: 3đ\n\nAnh/chị quan tâm phân khúc nào ạ?", o("da"));
    expect(r).toEqual([b("Dạ anh Hùng, máy để bàn bên em tháng này có giá như sau ạ:\n• CTS10: 1đ\n• 𝐂𝐓𝐒𝟐𝟎: 2đ\n• CTD50: 3đ"), b("Anh quan tâm phân khúc nào ạ?")]);
  });
  it("đoạn văn dài không tách theo câu", () => {
    const cau = "Máy dùng màng RO lọc sạch vi khuẩn, kim loại nặng và tạp chất trong nước máy, nước giếng khoan ạ.";
    expect(dungTinGui([cau, cau, cau, cau].join(" "), o("da"))).toHaveLength(1);
  });
});

describe("dungTinGui: cụm bullet và đoạn dài giữ nguyên một đoạn", () => {
  const bul = (i: number) => `• Bộ ${i}: 179.950.000 đ + quà tặng trị giá 27.850.000 đ, phù hợp căn hộ chung cư hoặc gia đình ít người.`;
  it("dưới ~300 ký tự: câu dẫn + bullet chung một tin", () => {
    const r = dungTinGui(`Dạ, hiện bên em có 2 bộ lọc tổng ạ:\n${bul(1)}\n${bul(2)}`, o("gioi_thieu"));
    expect(r).toHaveLength(3); // giới thiệu · câu dẫn + 2 bullet · hotline
    expect(r[1]).toMatch(/^Dạ, hiện bên em[\s\S]*• Bộ 1[\s\S]*• Bộ 2/);
  });
  it("cụm có bullet quá ~300 vẫn là MỘT tin (anh Dũng 2026-12-07: không tách trong một cụm)", () => {
    const r = dungTinGui(`Dạ, bên em có 4 bộ ạ:\n${[1, 2, 3, 4].map(bul).join("\n")}`, o("da"));
    expect(r).toHaveLength(1);
    expect(r[0].match(/• Bộ/g)).toHaveLength(4);
  });
  it("bullet ngắn vẫn chung một tin", () => {
    expect(dungTinGui("Em gửi giá ạ:\n• A: 1đ\n• B: 2đ", o("da"))).toHaveLength(1);
  });
  it("câu ngắn cuối đi liền câu trước dù quá trần (đủ nghĩa)", () => {
    const dai = "Máy lọc tổng xử lý toàn bộ nước sinh hoạt cho cả nhà: tắm, giặt, nấu ăn đều dùng nước đã lọc, bảo vệ da tóc và thiết bị điện như máy giặt, bình nóng lạnh khỏi cặn vôi ạ.";
    const r = dungTinGui(`${dai} ${dai} Anh cần thêm gì cứ nhắn em ạ.`, o("da"));
    expect(r.at(-1)).toMatch(/cứ nhắn em ạ\.\u2063$/);
    expect(r.at(-1)!.length).toBeGreaterThan(100);
  });
});

describe("chiaNhom (anh Dũng 2026-12-11): [câu chào] · [nội dung chính] · [câu chốt]", () => {
  const T = (...x: string[]) => x.map((c) => `${c}\u2063`);
  it("chào riêng; câu hỏi / lời mời SĐT cuối là câu chốt", () => {
    const tin = T("Chào anh!", "Dạ CTS20 giá 1đ ạ.", "• CTS10: 1đ\n• CTS20: 2đ", "Anh để lại SĐT giúp em ạ.", "Mức giá này hợp không ạ?");
    expect(chiaNhom(tin, "chao")).toEqual({ chao: tin.slice(0, 1), chinh: tin.slice(1, 3), chot: tin.slice(3) });
  });
  it("lượt 'Dạ': không có câu chào; nội dung luôn giữ ít nhất một đoạn dù là câu hỏi", () => {
    const tin = T("Dạ anh cho em hỏi nhà mình mấy người ạ?");
    expect(chiaNhom(tin, "da")).toEqual({ chao: [], chinh: tin, chot: [] });
  });
  it("đoạn có danh sách '• ' không bị coi là câu chốt", () => {
    const tin = T("Chào anh!", "Dạ em gửi ạ.", "Giá các bộ, anh xem có hợp không ạ?\n• A: 1đ");
    expect(chiaNhom(tin, "gioi_thieu").chot).toEqual([]);
  });
});
