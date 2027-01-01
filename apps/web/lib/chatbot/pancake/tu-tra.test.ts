// chép từ GWT-ERP tests/chatbot/pancake-tu-tra.test.ts @c2f3719 (bỏ ca thẻ, ảnh, quảng cáo, Bắp; vòng gọi viết lại cho GPT)
import { describe, expect, it, vi } from "vitest";

import type { CongCuTra } from "./cong-cu/cong-cu-tra.ts";
import type { goiGpt } from "./openai.ts";
import {
  boDaLap, boMarkdown, CONG_CU, dungLoiDanTuTra, HOI_DONG_MAY, HOI_PHAN_KHUC, dungTinTuTra, huaBaoLai, kiemCanCu, LUAT_GIONG, LUAT_THAI_DO, LUAT_XUNG_HO, MOI_SDT, MUA_O_DAU,
  moiSdtCuoi, soanTuTra, tuHenLich, tuTuyetDoi, type LuongTra,
} from "./tu-tra.ts";

type Goi = (messages: unknown[], tools: unknown[]) => ReturnType<typeof goiGpt>;
type Msg = { role: string; content?: unknown; tool_call_id?: string; tool_calls?: unknown[] };

const L: LuongTra = {
  cauHoi: "giá máy để bàn sao em\nsđt anh 0912345678", khachDaNoi: ["anh Tuấn hỏi"], maMay: null, // pii-ok: số giả
  lichSu: ["GWT: Dạ em chào anh", "Khách: nhà 4 người"], daCoSdt: true, soCuoc: null,
};
const BANG_GIA = "BẢNG GIÁ NIÊM YẾT MASTERDATA (đã gồm VAT):\n- Máy để bàn: CTS10 30.950.000 đ, CTS20 36.950.000 đ";
const congCu = (): CongCuTra => ({
  timTaiLieu: vi.fn(async () => [{ tieuDe: "Lắp đặt", noiDung: "Lắp trong 2 giờ." }]),
  traMay: vi.fn(async () => "SỐ LIỆU MASTERDATA cho CTS20:\n- Giá niêm yết CTS20: 12.990.000 đ (đã gồm VAT)"),
  bangGia: vi.fn(async () => BANG_GIA),
  tonKho: vi.fn(async (ma: string) => `TỒN KHO SHOPEE: ${ma} — còn hàng.`),
});
const goiCu = (calls: Array<[string, string, unknown]>, content: string | null = null) => ({
  message: { content, tool_calls: calls.map(([id, name, args]) => ({ id, function: { name, arguments: typeof args === "string" ? args : JSON.stringify(args) } })) },
  finish: "tool_calls",
});
const chu = (content: string, finish = "stop") => ({ message: { content }, finish });
const CHOT = { so_cuoc: { nhu_cau: "", da_xong: [], con_mo: [] }, tra_loi: "", can_cu: [], can_nv: false, khong_tra_loi: false, ly_do: "", xung_ho: { goi: "anh", xung: "em" } };
const chot = (v: Partial<typeof CHOT> | Record<string, unknown>) => goiCu([["c", "chot_tra_loi", { ...CHOT, ...v }]]);
const chay = (goi: Goi, l: LuongTra = L, c: CongCuTra = congCu(), hotline = "") => soanTuTra(l, { congCu: c, goi, hotline });
const msgs = (goi: ReturnType<typeof vi.fn<Goi>>, lan: number) => goi.mock.calls[lan][0] as Msg[];

describe("dungTinTuTra — thẻ đã gửi 24 giờ (anh Dũng 11/12)", () => {
  it("có danh sách → một dòng nêu thẻ không gửi lại; không có → không dòng đó", () => {
    expect(dungTinTuTra({ ...L, theDaGui: ["sosanhwh2", "catalogue"] })).toContain("THẺ GWT ĐÃ GỬI TRONG 24 GIỜ (KHÔNG gửi lại): sosanhwh2, catalogue");
    expect(dungTinTuTra(L)).not.toContain("THẺ GWT ĐÃ GỬI");
  });
});

describe("soanTuTra — xem ảnh (anh Dũng 09/12)", () => {
  const LA = { ...L, anh: [{ nguoi: "GWT" as const, url: "https://content.pancake.vn/sale.jpg" }] };
  it("có ảnh → tin đầu là mảng: chữ + nhãn + image_url", async () => {
    const goi = vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ em gửi anh thông tin ạ." }));
    await chay(goi, LA);
    const c = msgs(goi, 0)[1].content as { type: string; text?: string; image_url?: { url: string } }[];
    expect(Array.isArray(c)).toBe(true);
    expect(c[0].text).toContain("TIN KHÁCH ĐANG CHỜ");
    expect(c.at(-1)).toEqual({ type: "image_url", image_url: { url: "https://content.pancake.vn/sale.jpg" } });
    expect(c.some((k) => k.text?.includes("Ảnh 1 — GWT gửi"))).toBe(true);
  });
  it("gọi kèm ảnh hỏng (vd không tải được ảnh) → gọi lại không ảnh", async () => {
    const goi = vi.fn<Goi>().mockRejectedValueOnce(new Error("CLAUDE_HTTP_400")).mockResolvedValueOnce(chot({ tra_loi: "Dạ em gửi anh thông tin ạ." }));
    const k = await chay(goi, LA);
    expect(k.traLoi).toContain("thông tin");
    expect(typeof msgs(goi, 1)[1].content).toBe("string");
  });
  it("không ảnh → tin đầu vẫn là chuỗi; lỗi gọi không ảnh thì ném ra", async () => {
    const goi = vi.fn<Goi>().mockRejectedValueOnce(new Error("CLAUDE_MANG"));
    await expect(chay(goi)).rejects.toThrow("CLAUDE_MANG");
    expect(typeof msgs(goi, 0)[1].content).toBe("string");
  });
});

describe("soanTuTra — thẻ trả lời nhanh (2026-11-30)", () => {
  it("chọn thẻ một tin, tra_loi rỗng → the + theTin [1], không chặn", async () => {
    const goi = vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "GN610product", the_tin: 1, tra_loi: "" }));
    const k = await chay(goi);
    expect(k).toMatchObject({ the: "GN610product", theTin: [1], traLoi: "", chanTuGui: [] });
  });
  it("tên thẻ bịa → bỏ thẻ; tra_loi rỗng thì TU_TRA_RONG", async () => {
    await expect(chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "the-bia", the_tin: 1, tra_loi: "" })))).rejects.toThrow("TU_TRA_RONG");
  });
  it("tin của NV (CTD50KM tin 1 — quà cũ) / thẻ nhiều tin không chọn được tin → chặn tự gửi", async () => {
    const k1 = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "CTD50KM", the_tin: 1, tra_loi: "" })));
    expect(k1.chanTuGui.join(" ")).toContain("tin dành cho nhân viên");
    const k2 = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "whproductinfo", the_tin: 0, tra_loi: "" })));
    expect(k2.chanTuGui).toEqual(["chưa chọn được một tin trong thẻ whproductinfo"]);
  });
  it("tin thẻ có số tiền: giá khớp tập Masterdata → qua; lệch / đọc hỏng → chặn", async () => {
    const c = { ...congCu(), giaDanhMuc: vi.fn(async () => new Set([40350000, 34297500, 14900000, 3000000])) };
    const ok = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "CTS20KM", the_tin: 1, tra_loi: "" })), L, c);
    expect(ok.chanTuGui).toEqual([]);
    const c2 = { ...congCu(), giaDanhMuc: vi.fn(async () => new Set([40350000])) };
    const lech = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "CTS20KM", the_tin: 1, tra_loi: "" })), L, c2);
    expect(lech.chanTuGui.join(" ")).toContain("giá lệch Masterdata");
    const hong = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ the: "CTS20KM", the_tin: 1, tra_loi: "" })));
    expect(hong.chanTuGui.join(" ")).toContain("không đọc được giá Masterdata");
  });
});

describe("soanTuTra — 5 ca của plan", () => {
  it("(a) tra_may rồi chot_tra_loi có căn cứ đúng → chanTuGui rỗng; tin công cụ đúng tool_call_id", async () => {
    const c = congCu();
    const goi = vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "tra_may", { ma: "CTS20" }]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ CTS20 bên em giá 12.990.000 đ ạ.", can_cu: [{ y: "giá CTS20", trich: "Giá niêm yết CTS20: 12.990.000 đ" }] }));
    const r = await chay(goi, L, c);
    expect(r).toEqual({ traLoi: "Dạ CTS20 bên em giá 12.990.000 đ ạ.", canNv: false, khongTraLoi: false, lyDo: "", chanTuGui: [], xungHo: { goi: "anh", xung: "em" },
      soCuoc: { nhu_cau: "", da_xong: [], con_mo: [], xung_ho: { goi: "anh", xung: "em" } } });
    expect(c.traMay).toHaveBeenCalledWith("CTS20");
    const m = msgs(goi, 1);
    expect(m[0].role).toBe("system");
    expect(m[1].role).toBe("user");
    expect(m[2]).toMatchObject({ role: "assistant", tool_calls: [{ id: "t1", type: "function", function: { name: "tra_may" } }] });
    expect(m[3]).toMatchObject({ role: "tool", tool_call_id: "t1", content: expect.stringContaining("12.990.000 đ") });
    expect(goi.mock.calls[0][1]).toBe(CONG_CU);
  });
  it("(b) số 12.990.000 không có câu trích → chanTuGui nêu số đó", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ CTS20 giá 12.990.000 đ ạ." })));
    expect(r.chanTuGui).toEqual([expect.stringContaining("số 12.990.000 không có câu trích")]);
  });
  it("(c) arguments hỏng ở vòng 1 → tin công cụ báo đọc không được, vòng 2 vẫn chạy", async () => {
    const goi = vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "tra_may", "{hỏng"]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ anh cho em xin mã máy ạ." }));
    const r = await chay(goi);
    expect(r.traLoi).toBe("Dạ anh cho em xin mã máy ạ.");
    expect(msgs(goi, 1).at(-1)).toEqual({ role: "tool", tool_call_id: "t1", content: "Đối số không đọc được, gọi lại." });
  });
  it("(c') chot_tra_loi hỏng arguments → không chốt, gọi lại; công cụ khác cùng lượt vẫn chạy", async () => {
    const goi = vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "bang_gia", { nhom: "de_ban" }], ["c", "chot_tra_loi", "{\"tra_loi\":"]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ em gửi anh giá ạ." }));
    await chay(goi);
    expect(msgs(goi, 1).slice(-2)).toEqual([
      { role: "tool", tool_call_id: "t1", content: BANG_GIA },
      { role: "tool", tool_call_id: "c", content: "Đối số không đọc được, gọi lại." },
    ]);
  });
  it("(d) khong_tra_loi + tra_loi rỗng → khongTraLoi, canNv, không ném", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "", can_nv: true, khong_tra_loi: true, ly_do: "khách hỏi showroom Đà Nẵng" })));
    expect(r).toMatchObject({ traLoi: "", khongTraLoi: true, canNv: true, lyDo: "khách hỏi showroom Đà Nẵng", chanTuGui: [] });
  });
  it("(e) 5 vòng toàn gọi công cụ → TU_TRA_QUA_VONG", async () => {
    const lap = vi.fn<Goi>(async () => goiCu([["t", "tim_tai_lieu", { cau: "x" }]]));
    await expect(chay(lap)).rejects.toThrow("TU_TRA_QUA_VONG");
    expect(lap).toHaveBeenCalledTimes(5);
  });
});

describe("soanTuTra — chặn và lỗi (chép ý ERP)", () => {
  it("bị cắt → TU_TRA_CAT; từ chối → TU_TRA_TU_CHOI; câu rỗng → TU_TRA_RONG", async () => {
    await expect(chay(vi.fn<Goi>().mockResolvedValueOnce(chu("Dạ", "length")))).rejects.toThrow("TU_TRA_CAT");
    await expect(chay(vi.fn<Goi>().mockResolvedValueOnce({ message: { content: null, refusal: "không" }, finish: "stop" } as never))).rejects.toThrow("TU_TRA_TU_CHOI");
    await expect(chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "  " })))).rejects.toThrow("TU_TRA_RONG");
  });
  it("kết bằng chữ thường; công cụ lỗi → tin báo lỗi, vòng vẫn chạy; hứa báo lại không chuyển NV → chặn", async () => {
    const c = congCu();
    vi.mocked(c.traMay).mockRejectedValueOnce(new Error("hỏng"));
    const goi = vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "tra_may", { ma: "CTS20" }]]))
      .mockResolvedValueOnce(chu("Dạ em kiểm tra rồi báo lại anh ạ."));
    const r = await chay(goi, L, c);
    expect(r.traLoi).toBe("Dạ em kiểm tra rồi báo lại anh ạ.");
    expect(r.chanTuGui).toEqual(["không gọi chot_tra_loi — không có căn cứ để kiểm", "nháp hứa báo lại mà không chuyển NV — NV theo dõi hoặc sửa trước khi gửi"]);
    expect(msgs(goi, 1).at(-1)).toMatchObject({ tool_call_id: "t1", content: "Tra lỗi, thử cách khác hoặc nói em kiểm tra rồi báo lại." });
  });
  it("hứa báo lại KÈM can_nv → không chặn (NV giữ lời hứa); canNv ra riêng", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ em kiểm tra rồi báo lại anh ạ.", can_nv: true, ly_do: "thiếu dữ liệu" })));
    expect(r).toMatchObject({ canNv: true, lyDo: "thiếu dữ liệu", chanTuGui: [] });
  });
  it("tự hẹn lịch → chặn", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ anh tiện ngày nào để kỹ thuật qua khảo sát ạ?" })));
    expect(r.chanTuGui).toEqual(["nháp tự hẹn ngày giờ — việc hẹn lịch là của NV, sửa trước khi gửi"]);
  });
  it("trích bịa → chặn nêu ý; nói quá nguồn → chặn nêu từ", async () => {
    const bia = await chay(vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "tra_may", { ma: "CTS20" }]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ CTS20 giá 12.990.000 đ ạ.", can_cu: [{ y: "giá CTS20", trich: "CTS20 giá 12.990.000 đ kèm quà 5 triệu" }] })));
    // trích bịa không phải căn cứ cho cả ý lẫn số trong nó
    expect(bia.chanTuGui).toEqual(["căn cứ không khớp dữ liệu tra (có thể bịa): giá CTS20; số 12.990.000 không có câu trích"]);
    const c = congCu();
    vi.mocked(c.timTaiLieu).mockResolvedValueOnce([{ tieuDe: "Xuất xứ", noiDung: "Lõi thay thế do hãng cung cấp trực tiếp." }]);
    const qua = await chay(vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "tim_tai_lieu", { cau: "lõi có sẵn không" }]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ, lõi lọc luôn có sẵn ạ." })), L, c);
    expect(qua.chanTuGui).toEqual(["nói quá nguồn: «luôn có»"]);
  });
  it("công cụ lạ → tin báo không có; nhóm bang_gia chuyển đúng", async () => {
    const c = congCu();
    const goi = vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "xoa_het", {}], ["t2", "bang_gia", { nhom: "de_ban" }]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ em gửi anh giá ạ." }));
    await chay(goi, L, c);
    expect(msgs(goi, 1).at(-2)).toEqual({ role: "tool", tool_call_id: "t1", content: "Không có công cụ xoa_het." });
    expect(c.bangGia).toHaveBeenCalledWith("de_ban");
  });
  it("hotline trong lời dặn là nguồn: trích hotline → không chặn", async () => {
    const goi = vi.fn<Goi>().mockResolvedValue(chot({
      tra_loi: "Dạ anh/chị gọi hotline 1900 1234 để được hỗ trợ nhanh ạ.", can_cu: [{ y: "hotline", trich: "đưa hotline 1900 1234" }], // pii-ok: số giả
    }));
    const r = await chay(goi, L, congCu(), "1900 1234"); // pii-ok: số giả
    expect(r.chanTuGui).toEqual([]);
    expect((msgs(goi, 0)[0].content as string)).toContain("đưa hotline 1900 1234"); // pii-ok: số giả
  });
  it("tin user: lịch sử + tin đang chờ che PII, máy bộ phân loại, đã để số", async () => {
    const goi = vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ em ghi nhận ạ." }));
    await chay(goi, { ...L, maMay: "CTS20" });
    const user = msgs(goi, 0)[1].content as string;
    expect(user).toContain("- «GWT: Dạ em chào anh»");
    expect(user).toContain("- «sđt anh {SĐT}»");
    expect(user).not.toContain("0912345678"); // pii-ok: số giả
    expect(user).toContain("Máy bộ phân loại ghi (có thể sai, lời khách thắng): CTS20");
    expect(user).toContain("Khách đã để số điện thoại: có");
  });
  it("sổ cuộc chat: tin user có khối sổ + cách gọi đã biết; chưa có sổ → báo dựng; sổ mới che SĐT và mang xung_ho", async () => {
    const SO = { nhu_cau: "nhà 4 người", da_xong: ["đã báo giá CTS20"], con_mo: ["hỏi lắp mất bao lâu"], xung_ho: { goi: "cô" as const, xung: "chau" as const } };
    const goi = vi.fn<Goi>().mockResolvedValue(chot({
      tra_loi: "Dạ cháu ghi nhận ạ.", xung_ho: { goi: "cô", xung: "chau" },
      so_cuoc: { nhu_cau: "nhà 4 người, số 0912345678", da_xong: ["đã báo giá CTS20"], con_mo: [] }, // pii-ok: số giả
    }));
    const r = await chay(goi, { ...L, soCuoc: SO });
    const tin = msgs(goi, 0)[1].content as string;
    expect(tin).toContain("SỔ CUỘC CHAT (bot ghi ở lượt trước):\n- Nhu cầu: «nhà 4 người»\n- Đã xong: «đã báo giá CTS20»\n- Còn mở: «hỏi lắp mất bao lâu»");
    expect(tin).toContain("Cách gọi khách đã biết: cô/chau");
    expect(r.xungHo).toEqual({ goi: "cô", xung: "chau" });
    expect(r.soCuoc).toEqual({ nhu_cau: "nhà 4 người, số {SĐT}", da_xong: ["đã báo giá CTS20"], con_mo: [], xung_ho: { goi: "cô", xung: "chau" } });
    await chay(goi, L);
    const tin2 = msgs(goi, 1)[1].content as string;
    expect(tin2).toContain("— (chưa có — lần này dựng sổ từ hội thoại)");
    expect(tin2).not.toContain("Cách gọi khách đã biết");
    await chay(goi, { ...L, xungHoMacDinh: { goi: "anh", xung: "em" } });
    const tin3 = msgs(goi, 2)[1].content as string;
    expect(tin3).toContain("Cách gọi tạm (đoán theo tên Facebook, khách tự xưng khác thì theo khách): anh/em");
    expect(tin3).not.toContain("Cách gọi khách đã biết");
  });
  it("chữ thường không chốt, câu không số, không hứa → vẫn chặn (không có căn cứ để kiểm)", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chu("Dạ máy CTS20 có nước nóng và lạnh ạ.")));
    expect(r).toMatchObject({ traLoi: "Dạ máy CTS20 có nước nóng và lạnh ạ.", chanTuGui: ["không gọi chot_tra_loi — không có căn cứ để kiểm"], xungHo: null, soCuoc: null });
  });
  it("so_cuoc hỏng mà xung_ho hợp lệ → sổ vẫn mang xung_ho", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ cháu ghi nhận ạ.", so_cuoc: "hỏng", xung_ho: { goi: "bác", xung: "chau" } })));
    expect(r.xungHo).toEqual({ goi: "bác", xung: "chau" });
    expect(r.soCuoc).toEqual({ nhu_cau: "", da_xong: [], con_mo: [], xung_ho: { goi: "bác", xung: "chau" } });
  });
  it("xung_ho lạ → xungHo null", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ ạ.", xung_ho: { goi: "mày", xung: "tao" } })));
    expect(r.xungHo).toBeNull();
  });
  it("hậu xử lý: bỏ markdown #, lặp \"Dạ\", câu mời SĐT xuống cuối", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: `## Lọc tổng\nDạ CTS20 có nước lạnh ạ. ${MOI_SDT}\n\nDạ em gửi thêm: máy có soda ạ.` })));
    expect(r.traLoi).toBe(`Lọc tổng\nDạ CTS20 có nước lạnh ạ.\n\nEm gửi thêm: máy có soda ạ.\n\n${MOI_SDT}`);
  });
});

// Review 2026-11-25: số chỉ căn cứ được bằng KẾT QUẢ CÔNG CỤ (hoặc hotline) — không bằng giá ví dụ của lời dặn hay lời khách.
describe("soanTuTra — nguồn của con số", () => {
  it("(a) số lấy từ câu ví dụ của LUAT_GIONG, không công cụ nào trả → chặn", async () => {
    const vd = "Dạ máy CTS20 bên em tháng này đang khuyến mãi còn 34.297.500 đ (giá niêm yết 40.350.000 đ) ạ.";
    expect(dungLoiDanTuTra("")).toContain(vd);
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: vd, can_cu: [{ y: "giá CTS20", trich: vd }] })));
    expect(r.chanTuGui).toEqual([expect.stringContaining("số 34.297.500 không có câu trích")]);
  });
  it("(b) khách tự nêu 5.000.000, câu trả lời lặp lại và trích lời khách → chặn", async () => {
    const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: "Dạ CTS20 giá 5.000.000 đ ạ.", can_cu: [{ y: "giá", trich: "giá CTS20 5.000.000 đúng không" }] })),
      { ...L, cauHoi: "giá CTS20 5.000.000 đúng không" });
    expect(r.chanTuGui).toEqual([expect.stringContaining("số 5.000.000 không có câu trích")]);
  });
  it("(c) số có trong kết quả tra_may, trích đúng → qua", async () => {
    const r = await chay(vi.fn<Goi>()
      .mockResolvedValueOnce(goiCu([["t1", "tra_may", { ma: "CTS20" }]]))
      .mockResolvedValueOnce(chot({ tra_loi: "Dạ CTS20 bên em giá 12.990.000 đ ạ.", can_cu: [{ y: "giá", trich: "Giá niêm yết CTS20: 12.990.000 đ" }] })));
    expect(r.chanTuGui).toEqual([]);
  });
  it("(d) số hotline nơi gọi truyền vào → qua không cần trích; viết liền cũng qua", async () => {
    for (const cau of ["Dạ anh gọi hotline 1900 1234 giúp em ạ.", "Dạ anh gọi hotline 19001234 giúp em ạ."]) { // pii-ok: số giả
      const r = await chay(vi.fn<Goi>().mockResolvedValueOnce(chot({ tra_loi: cau })), L, congCu(), "1900 1234"); // pii-ok: số giả
      expect(r.chanTuGui).toEqual([]);
    }
  });
  // Đo 2026-12-08 (chạy thật): model ghi câu mời SĐT làm căn cứ, chép lệch xưng hô → cả tin bị chuyển NV oan.
  it("kiemCanCu: căn cứ là câu mời để lại SĐT (chép lệch) không chặn; khẳng định sai khác vẫn chặn", () => {
    const moi = { y: "lời mời để lại SĐT ở cuối tin báo giá", trich: "Chị cần tư vấn thêm có thể để lại số điện thoại để chuyên gia liên hệ ạ" };
    expect(kiemCanCu(`Dạ CTS20 có lõi RO ạ.\n\n${MOI_SDT}`, [moi], "nguồn không có câu mời", "")).toEqual([]);
    expect(kiemCanCu("Dạ CTS20 có lõi RO ạ.", [moi, { y: "lõi", trich: "CTS20 dùng lõi UF" }], "CTS20 dùng lõi RO", "")).toEqual(["lõi"]);
  });
  it("kiemCanCu: trích chữ (không số) từ lời dặn vẫn là căn cứ; trích mang số phải có trong nguonSo", () => {
    const he = "Khách hỏi mua ở đâu: mua trực tiếp với GWT qua Facebook. Ví dụ giá 22.950.000 đ.";
    expect(kiemCanCu("Dạ anh mua qua Facebook ạ.", [{ y: "kênh", trich: "mua trực tiếp với GWT qua Facebook" }], he, "")).toEqual([]);
    expect(kiemCanCu("Dạ giá 22.950.000 đ ạ.", [{ y: "giá", trich: "Ví dụ giá 22.950.000 đ" }], he, "")).toEqual(["số 22.950.000 không có câu trích"]);
  });
});

describe("CONG_CU (OpenAI strict)", () => {
  it("mỗi công cụ dạng function strict; mọi object additionalProperties false + required đủ khoá", () => {
    const kiem = (s: Record<string, unknown>): void => {
      if (s.type === "object") {
        expect(s.additionalProperties).toBe(false);
        expect([...(s.required as string[])].sort()).toEqual(Object.keys(s.properties as object).sort());
        for (const p of Object.values(s.properties as Record<string, Record<string, unknown>>)) kiem(p);
      }
      if (s.items) kiem(s.items as Record<string, unknown>);
    };
    for (const t of CONG_CU) {
      expect(t.type).toBe("function");
      expect(t.function.strict).toBe(true);
      kiem(t.function.parameters);
    }
    expect(CONG_CU.map((t) => t.function.name)).toEqual(["tim_tai_lieu", "tra_may", "bang_gia", "ton_kho", "chot_tra_loi"]);
  });
  it("chot_tra_loi: so_cuoc đầu, the + the_tin TRƯỚC tra_loi, can_cu ngay sau tra_loi, có xung_ho (enum), không đọc ảnh khách", () => {
    const p = CONG_CU.find((t) => t.function.name === "chot_tra_loi")!.function.parameters as { properties: Record<string, { properties?: Record<string, { enum?: string[] }> }> };
    const khoa = Object.keys(p.properties);
    expect(khoa[0]).toBe("so_cuoc");
    expect(khoa.indexOf("can_cu")).toBe(khoa.indexOf("tra_loi") + 1);
    expect([...khoa].sort()).toEqual(["can_cu", "can_nv", "khong_tra_loi", "ly_do", "so_cuoc", "the", "the_tin", "tra_loi", "xung_ho"]);
    expect(khoa.indexOf("the_tin")).toBe(khoa.indexOf("the") + 1);
    expect(khoa.indexOf("tra_loi")).toBe(khoa.indexOf("the_tin") + 1);
    expect(p.properties.xung_ho.properties!.goi.enum).toEqual(["anh", "chị", "anh/chị", "cô", "chú", "bác", "ông", "bà", "em"]);
    expect(p.properties.xung_ho.properties!.xung.enum).toEqual(["em", "chau"]);
    expect(JSON.stringify(CONG_CU)).not.toMatch(/ảnh khách|may_trong_anh/);
  });
});

describe("lời dặn", () => {
  const he = dungLoiDanTuTra("");
  it("không chào, xưng hô theo luật GIỌNG, không còn nháp / thẻ / ảnh", () => {
    expect(he).toContain("KHÔNG tự chào, không tự giới thiệu — hệ thống tự thêm lời chào");
    expect(he).toContain("ghi `xung_ho`: cách gọi khách suy từ hội thoại theo luật GIỌNG");
    for (const s of ["NHÁP; nhân viên sẽ xem trước", "Thẻ trả lời nhanh", "ẢNH KHÁCH GỬI", "ảnh khách", "chot_nhap", "CÁCH GWT TRẢ LỜI"]) expect(he).not.toContain(s);
    expect(he).toContain("Viết xong thì gọi chot_tra_loi đúng một lần.");
  });
  it("bảng giá nhiều máy: không kể từng món nhưng PHẢI ghi tổng giá trị quà mỗi máy", () => {
    expect(he).toContain("mỗi máy có quà PHẢI ghi tổng giá trị quà ngay sau giá");
    expect(he).toContain("+ quà tặng trị giá <tổng giá trị quà>");
    expect(he).not.toContain("gửi bảng giá nhiều máy thì không kèm đoạn quà");
  });
  it("không quảng cáo + hỏi chung chung → viết theo KHUNG hỏi lại ba dòng (2026-12-07); mẫu qua được lớp căn cứ, nói quá", () => {
    expect(he).toContain(`MẪU HỎI LẠI:\n${HOI_DONG_MAY}`);
    const tin = HOI_DONG_MAY.split("\n\n");
    expect(tin).toHaveLength(5); // câu dẫn · để bàn · âm tủ bếp · lọc tổng · câu hỏi — mỗi dòng máy MỘT tin (anh Dũng 2026-12-07)
    expect(tin.slice(1, 4).map((t) => t.split("\n")[0])).toEqual(["**Máy để bàn (CTS10, CTS20, CTD50)**", "**Máy âm tủ bếp (USH10, GN610, GN620, DN810)**", "**Lọc tổng đầu nguồn (WH15A, WH30A)**"]);
    expect(tin[1]).toContain("Dùng bình chứa hoặc nối trực tiếp đường nước");
    const canCu = HOI_DONG_MAY.split("\n").filter((d) => d && !d.startsWith("**")).map((d) => ({ y: d, trich: d }));
    expect(kiemCanCu(HOI_DONG_MAY, canCu, he, "")).toEqual([]);
    expect(tuTuyetDoi(HOI_DONG_MAY, "")).toEqual([]);
  });
  it("báo giá từ 2 máy: câu cuối hỏi phân khúc, không mời SĐT; khách chọn thì gửi thẻ giới thiệu có ảnh (2026-12-07)", () => {
    expect(he).toContain(`câu CUỐI hỏi khách quan tâm phân khúc / máy nào để tư vấn kỹ hơn (vd "${HOI_PHAN_KHUC}" — tự viết theo hội thoại, không cần đúng chữ)`);
    expect(he).not.toMatch(/chép NGUYÊN VĂN MẪU|đúng câu "Anh\/chị quan tâm phân khúc/); // không fix cứng câu chữ (anh Dũng 2026-12-07)
    expect(he).toContain("MẪU HỎI LẠI dưới đây là KHUNG");
    expect(he).toContain("gửi THẺ GIỚI THIỆU của máy đó");
    for (const t of ["CTS20", "CTD50", "CTS10info", "GN610product"]) expect(he).toContain(`- ${t}:`);
  });
  it("có luật quảng cáo (chép ERP, 2026-11-30): câu chung chung → chỉ mã quảng cáo, không liệt kê máy khác", () => {
    expect(he).toContain("Có dòng \"Khách vừa nhắn từ quảng cáo\"");
    expect(he).toContain("KHÔNG liệt kê các máy khác cùng nhóm");
  });
  it("giữ luật cứng ERP: giọng, thái độ, số liệu, chuyển NV, hẹn lịch, căn cứ, danh mục", () => {
    expect(he).toContain(`GIỌNG (luật cứng): ${LUAT_GIONG} ${LUAT_XUNG_HO}`);
    expect(he).toContain(`THÁI ĐỘ (luật cứng): ${LUAT_THAI_DO}`);
    for (const s of ["mỗi đoạn văn tối đa 2 câu", "Trình bày theo CỤM", "KHÔNG gửi lại", "Hỏi TỐI ĐA MỘT câu", "Khách hỏi giá, hỏi tư vấn, để lại số KHÔNG phải can_nv", "KHÔNG dùng # hay markdown khác",
      "CHỈ được lấy từ kết quả công cụ", "điểm bán, showroom, đại lý", "khong_tra_loi = true", "KHÔNG tự hướng dẫn sửa", "KHÔNG tư vấn cách xử lý",
      "KHÔNG tự hẹn ngày giờ, KHÔNG báo chi phí lắp / khảo sát / thi công", "ghi can_cu cho MỖI con số", "Ý không chép được nguyên văn nghĩa là không có dữ liệu: BỎ ý đó khỏi tra_loi",
      "Máy để bàn: CTS10, CTS20, CTD50;", "Đã ngừng bán MÁY nhưng vẫn bán LÕI và vẫn bảo hành: B04", "Dòng «— cách N ngày —» trong hội thoại",
      "KHÔNG nhắc lại, KHÔNG gửi lại, trừ khi khách hỏi lại đúng điều đó", "Cả câu trả lời tối đa 6 đoạn", "KHÔNG dùng từ tuyệt đối"]) expect(he).toContain(s);
    expect(LUAT_THAI_DO).toContain("KHÔNG tự hẹn, đề nghị hay chốt ngày giờ khảo sát");
    expect(LUAT_GIONG).toContain('Gọi khách "anh", "chị" hay "anh/chị" thì xưng "em" — KHÔNG xưng "cháu"');
  });
  it("hotline: có số → đưa đúng số; không có → không đưa số nào", () => {
    expect(dungLoiDanTuTra("1900 1234")).toContain("đưa hotline 1900 1234"); // pii-ok: số giả
    expect(he).toContain("chưa có số hotline trong dữ liệu — KHÔNG đưa số nào");
    expect(he).not.toContain("đưa hotline");
  });
  it("dungTinTuTra: có quảng cáo thì kèm dòng «Khách vừa nhắn từ quảng cáo»", () => {
    expect(dungTinTuTra({ ...L, quangCao: { adId: "1", ten: "260828-Engage-CTD50-Người dùng" } }))
      .toContain("Khách vừa nhắn từ quảng cáo: MÁY LỌC UỐNG CTD50");
  });
  it("dungTinTuTra: không có dòng quảng cáo", () => {
    expect(dungTinTuTra(L)).not.toContain("quảng cáo");
  });
});

// Chặn bịa lớp 6 (đã chốt 2026-10-23): trích nguyên văn, code kiểm câu trích có thật + số nằm trong câu trích.
describe("kiemCanCu", () => {
  const NGUON = "SỐ LIỆU MASTERDATA cho WH15AECO:\n- Giá niêm yết WH15AECO: 119.950.000 đ (đã gồm VAT)\n- Mô tả: Giải pháp lọc tổng GE 15A ECO - Tập trung vào làm mềm nước";
  it("trích nguyên văn (khác hoa/thường, khoảng trắng, markdown) + số nằm trong trích → đạt", () => {
    expect(kiemCanCu("Dạ WH15AECO giá 119.950.000 đ, tập trung vào làm mềm nước ạ.", [
      { y: "giá", trich: "Giá niêm yết WH15AECO:  119.950.000 đ" },
      { y: "mô tả", trich: "**tập trung vào làm mềm nước**" },
    ], NGUON)).toEqual([]);
  });
  it("trích không có trong dữ liệu → trả ý đó", () => {
    expect(kiemCanCu("Dạ bản ECO xử lý cặn canxi, magie ạ.", [{ y: "mô tả ECO", trich: "xử lý cặn canxi, magie" }], NGUON)).toEqual(["mô tả ECO"]);
  });
  it("chữ số trong mã máy (GN610, DN810) không phải số cần trích; số tiền vẫn bắt (2026-11-30)", () => {
    expect(kiemCanCu("Dạ GN610 là máy âm tủ bếp, khác DN810 ạ.", [], NGUON)).toEqual([]);
    expect(kiemCanCu("Dạ GN610 còn 11.865.000 đ ạ.", [], NGUON)).toEqual(["số 11.865.000 không có câu trích"]);
  });
  it("số đáng kể không nằm trong câu trích nào → trả số; số nhỏ không bắt", () => {
    expect(kiemCanCu("Dạ giá 99.000.000 đ, lắp 2 giờ, máy CTS20 ạ.", [], NGUON)).toEqual(["số 99.000.000 không có câu trích"]);
    expect(kiemCanCu("Dạ lắp 2 giờ, máy CTS20 ạ.", [], NGUON)).toEqual([]);
  });
  it("chữ số in đậm và trích có '…' (từng phần phải có thật)", () => {
    expect(kiemCanCu("Dạ giá 𝟏𝟏𝟗.𝟗𝟓𝟎.𝟎𝟎𝟎 đ ạ.", [{ y: "giá", trich: "WH15AECO: 119.950.000 đ" }], NGUON)).toEqual([]);
    expect(kiemCanCu("Dạ ạ.", [{ y: "a", trich: "Giải pháp lọc tổng … làm mềm nước" }], NGUON)).toEqual([]);
    expect(kiemCanCu("Dạ ạ.", [{ y: "b", trich: "Giải pháp lọc tổng … khử phèn" }], NGUON)).toEqual(["b"]);
  });
  it("trích dài rớt ≤ 4 chữ so với nguồn → đạt; thêm chữ, đổi số, đảo thứ tự, rớt quá 4 chữ → không đạt (2026-11-30)", () => {
    const Q = "Quà tặng: 4. 01 Lõi NF trị giá 5.000.000 VNĐ (Được tặng dưới dạng voucher để đổi sản phẩm khi hết hạn lõi sau khi sử dụng 24 tháng); 5. Miễn phí vận chuyển\n"
      + "- Thông số kỹ thuật: Công suất làm nóng: 40 L/giờ (≥ 90°C). Công suất làm lạnh: 5 L/giờ (làm lạnh sâu tới 5°C).";
    const k = (trich: string) => kiemCanCu("Dạ ạ.", [{ y: "x", trich }], Q);
    expect(k("01 Lõi NF trị giá 5.000.000 VNĐ (Được tặng dưới dạng voucher để đổi sản phẩm khi hết hạn lõi sau 24 tháng)")).toEqual([]);
    expect(k("01 Lõi NF trị giá 5.000.000 VNĐ (Được tặng dưới dạng voucher để đổi sản phẩm khi hết hạn lõi sau 36 tháng)")).toEqual(["x"]);
    expect(k("Công suất làm lạnh: 40 L/giờ (≥ 90°C)")).toEqual(["x"]);
    expect(k("01 Lõi NF tặng miễn phí trị giá 5.000.000 VNĐ")).toEqual(["x"]);
    expect(k("01 Lõi NF voucher 24 tháng")).toEqual(["x"]); // rớt quá 4 chữ
  });
  it("trích nhiều dòng (dòng nguồn không liền nhau): từng dòng phải có, số đếm theo cả trích", () => {
    const N = "- Giá niêm yết GE CTS20: 39.950.000 đ (đã gồm VAT)\n- Chu kỳ thay lõi PCF: 12 tháng một lần\n- Khuyến mãi tháng này (giá bán trực tiếp): còn 33.957.500 đ";
    const tr = "Giá niêm yết GE CTS20: 39.950.000 đ (đã gồm VAT)\n- Khuyến mãi tháng này (giá bán trực tiếp): còn 33.957.500 đ";
    expect(kiemCanCu("Dạ CTS20 còn 33.957.500 đ (giá niêm yết 39.950.000 đ) ạ.", [{ y: "giá", trich: tr }], N)).toEqual([]);
    expect(kiemCanCu("Dạ ạ.", [{ y: "giá", trich: "Giá niêm yết GE CTS20: 39.950.000 đ\n- Khuyến mãi: còn 29.000.000 đ" }], N)).toEqual(["giá"]);
  });
  it("trích 'ảnh khách' không còn là căn cứ (bot không đọc ảnh)", () => {
    expect(kiemCanCu("Dạ máy trong ảnh là CTS20 ạ.", [{ y: "mã máy", trich: "ảnh khách" }], NGUON)).toEqual(["mã máy"]);
  });
});

describe("tuHenLich (đã chốt 2026-10-22)", () => {
  it.each([
    "Dạ em xin hẹn lịch khảo sát vào sáng mai lúc 9h được không ạ?",
    "Anh/chị tiện ngày nào để bên em qua khảo sát ạ?",
    "Dạ kỹ thuật bên em qua lắp thứ 7 này được ạ.",
    "Em đặt lịch khảo sát 14h30 chiều nay cho chị nhé.",
    "Mai bên em cho kỹ thuật tới nhà khảo sát ạ",
  ])("bắt: %s", (s) => expect(tuHenLich(s)).toBe(true));
  it.each([
    "Dạ nhân viên kỹ thuật sẽ liên hệ anh/chị để sắp xếp lịch khảo sát ạ.",
    "Dạ khảo sát lọc tổng tại Hà Nội miễn phí ạ. Lắp đặt mất khoảng 1-2 giờ.",
    "Dạ CTS20 giá 36.950.000 đ, có nước nóng ạ. Anh/chị dùng cho mấy người ạ?",
  ])("qua: %s", (s) => expect(tuHenLich(s)).toBe(false));
});

describe("huaBaoLai, tuTuyetDoi (2026-10-23)", () => {
  it("huaBaoLai: bắt lời hứa báo lại, không bắt câu thường", () => {
    expect(huaBaoLai("Phần mức diệt khuẩn em đang kiểm tra thêm, sẽ báo lại anh/chị ạ.")).toBe(true);
    expect(huaBaoLai("Em kiểm tra rồi phản hồi sớm cho anh ạ.")).toBe(true);
    expect(huaBaoLai("Dạ CTD50 không có nước lạnh ạ.")).toBe(false);
  });
  it("tuTuyetDoi: từ tuyệt đối nguồn không có thì báo; nguồn có đúng từ đó thì cho qua", () => {
    const nguon = "Lõi thay thế do hãng cung cấp trực tiếp, đặt qua fanpage hoặc hotline.";
    expect(tuTuyetDoi("Dạ, lõi lọc luôn có sẵn ạ. Anh/chị yên tâm không lo thiếu lõi ạ.", nguon)).toEqual(["luôn có", "không lo"]);
    expect(tuTuyetDoi("Dạ nước sau lọc đảm bảo chất lượng ạ.", "lọc RO/NF mới đảm bảo chất lượng nước uống")).toEqual([]);
    expect(tuTuyetDoi("Dạ máy có nhiều mức nhiệt độ ạ, lắp tại nhà luôn ạ.", "")).toEqual([]);
    expect(tuTuyetDoi("Dạ không loại lõi nào cần thay sớm ạ.", "")).toEqual([]);
  });
});

describe("moiSdtCuoi, boDaLap, boMarkdown", () => {
  it("moiSdtCuoi: câu mời SĐT luôn xuống cuối, nhận cả câu đã đổi Anh/Chị", () => {
    const qua = "Tháng này mua CTS20 anh/chị được tặng combo quà trị giá <tổng>, gồm các món sau ạ:\n- 02 bình gas";
    expect(moiSdtCuoi(`Dạ CTS20 bên em còn <giá> ạ. ${MOI_SDT}\n\n${qua}`)).toBe(`Dạ CTS20 bên em còn <giá> ạ.\n\n${qua}\n\n${MOI_SDT}`);
    expect(moiSdtCuoi(`Dạ giá ạ.\n\n${MOI_SDT}\n\n${qua}`)).toBe(`Dạ giá ạ.\n\n${qua}\n\n${MOI_SDT}`);
    const dung = `Dạ giá ạ.\n\n${MOI_SDT}`;
    expect(moiSdtCuoi(dung)).toBe(dung);
    expect(moiSdtCuoi("Dạ máy bên em có nước nóng ạ.")).toBe("Dạ máy bên em có nước nóng ạ.");
    const moiChi = MOI_SDT.replace("Anh/chị", "Chị");
    expect(moiSdtCuoi(`Dạ CTS20 bên em còn <giá> ạ. ${moiChi}\n\nQuà ạ.`)).toBe(`Dạ CTS20 bên em còn <giá> ạ.\n\nQuà ạ.\n\n${moiChi}`);
  });
  it("boDaLap: chỉ đoạn đầu giữ \"Dạ\"", () => {
    expect(boDaLap("Dạ CTS20 có nước lạnh ạ.\n\nDạ em gửi anh/chị giá ạ:\n- CTS20\n\nDạ, anh/chị để lại SĐT ạ."))
      .toBe("Dạ CTS20 có nước lạnh ạ.\n\nEm gửi anh/chị giá ạ:\n- CTS20\n\nAnh/chị để lại SĐT ạ.");
    expect(boDaLap("Dạ vâng ạ.\n\n  dạ vâng, em ghi nhận ạ.")).toBe("Dạ vâng ạ.\n\n  Vâng, em ghi nhận ạ.");
    const giu = "Dạ máy có nước nóng ạ.\nDạ thêm một dòng cùng đoạn ạ.\n\nDạy con dùng máy dễ ạ.\n\nDạ! ạ.";
    expect(boDaLap(giu)).toBe(giu);
  });
  it("boMarkdown giữ **…**, đầu dòng - / * / • thành '• ', bỏ tiêu đề #", () => {
    expect(boMarkdown("Dạ ạ:\n* **CTS10**: 30.950.000 đ\n- CTS20\n• CTS30\n## Lọc tổng")).toBe("Dạ ạ:\n• **CTS10**: 30.950.000 đ\n• CTS20\n• CTS30\nLọc tổng");
  });
});

describe("câu MUA Ở ĐÂU (anh Dũng 2026-12-07)", () => {
  const ld = dungLoiDanTuTra("1900 3363");
  it("câu cố định nằm trong lời dặn: hai kênh + fanpage có quà, không số, không link", () => {
    expect(MUA_O_DAU).toMatch(/Shopee Mall chính hãng hoặc qua fanpage/);
    expect(MUA_O_DAU).toMatch(/fanpage[\s\S]*quà/);
    expect(MUA_O_DAU).not.toMatch(/\d|http/);
    expect(ld).toContain(MUA_O_DAU);
    expect(ld).toMatch(/mua (?:sản phẩm )?ở đâu/);
  });
  it("trích câu cố định làm căn cứ thì qua lớp chặn căn cứ", () => {
    expect(kiemCanCu(MUA_O_DAU, [{ y: "kênh mua", trich: MUA_O_DAU }], ld, "")).toEqual([]);
  });
});

describe("hỏi quà CHUNG chưa rõ máy (anh Dũng 2026-12-07)", () => {
  const ld = dungLoiDanTuTra("1900 3363");
  it("lời dặn: không liệt kê quà từng máy, hỏi máy nào, khách chọn thì gửi thẻ KM máy đó", () => {
    const dong = ld.split("\n").find((d) => d.startsWith("Khách hỏi quà / khuyến mãi CHUNG")) ?? "";
    expect(dong).toMatch(/KHÔNG liệt kê quà từng máy/);
    expect(dong).toMatch(/quan tâm máy nào/);
    expect(dong).toMatch(/ĐÃ nói có quà trong hội thoại[^.]*KHÔNG nhắc lại/);
    expect(dong).toMatch(/CTS20KM/);
    expect(dong).toMatch(/KHÔNG phải thẻ giới thiệu/);
    expect(ld).toMatch(/NGOẠI LỆ[^`]*QUÀ[^`]*THẺ KHUYẾN MÃI/);
    expect(dong).toMatch(/`the`/);
  });
  it("lời dặn có MỘT luật chọn loại thẻ: giá / quà → thẻ KM, tư vấn → thẻ giới thiệu, khách chỉ đáp tên máy thì theo câu GWT vừa hỏi", () => {
    const dong = ld.split("\n").find((d) => d.startsWith("CHỌN LOẠI THẺ")) ?? "";
    expect(dong).toMatch(/giá \/ khuyến mãi \/ quà → thẻ khuyến mãi/);
    expect(dong).toMatch(/tính năng \/ thông tin \/ tư vấn → thẻ giới thiệu/);
    expect(dong).toMatch(/GWT hỏi máy nào để gửi giá \/ quà \/ khuyến mãi → thẻ khuyến mãi/);
    expect(ld.indexOf("CHỌN LOẠI THẺ")).toBeGreaterThan(ld.indexOf("THẺ TRẢ LỜI NHANH"));
  });
});
