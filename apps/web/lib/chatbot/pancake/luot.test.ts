import { describe, expect, it, vi } from "vitest";

import type { CauHinh } from "./cau-hinh.ts";
import type { HoiThoaiPancake, TinPancake } from "./doc.ts";
import type { DongHoiThoai, DongLuu, KhoPancake } from "./kho.ts";
import { DAU_BOT } from "./loc.ts";
import { chayMotLuot } from "./luot.ts";
import { NOI_DUNG_THE } from "./the-noi-dung.ts";
import type { KetQuaTra, LuongTra } from "./tu-tra.ts";

const PAGE = "P1";
const NOW = new Date("2026-11-25T14:00:00.000Z"); // 21:00 giờ VN, thứ tư → ngoài giờ làm
const lui = (giay: number) => new Date(NOW.getTime() - giay * 1000).toISOString();

const CH = (o: Partial<CauHinh> = {}): CauHinh => ({
  cheDo: "bat", trang: [], trangGui: new Set([PAGE]),
  gioLam: { ngay: new Set([1, 2, 3, 4, 5, 6]), tu: 480, den: 1080 }, gioBot: null,
  hotline: "0900000000", tranNgay: 20, modelPhanLoai: "m", modelTraLoi: "m", webhook: "w", demDir: "/tmp", ...o,
});

const tinKhach = (luc: string): TinPancake => ({
  id: "m1", message: "CTS20 giá bao nhiêu?", original_message: "CTS20 giá bao nhiêu?", inserted_at: luc, from: { id: "u1", name: "Hùng" },
});
const tinNv = (luc: string): TinPancake => ({
  id: "m2", message: "Em chào anh", original_message: "Em chào anh", inserted_at: luc, from: { id: "a1", admin_id: "ad1", name: "NV" },
});
const hoiThoai: HoiThoaiPancake = {
  id: "c1", type: "INBOX", seen: false, snippet: "", updated_at: lui(60), has_phone: false,
  from: { id: "u1", name: "Hùng" }, last_sent_by: { id: "u1" },
};
const TRA: KetQuaTra = {
  traLoi: "Máy CTS20 giá 10 triệu.\n\nBảo hành 12 tháng.", canNv: false, khongTraLoi: false, lyDo: "", chanTuGui: [], xungHo: null, soCuoc: null,
};

function khoGia(): KhoPancake & { hang: Map<string, DongHoiThoai>; khoa: Set<string> } {
  const hang = new Map<string, DongHoiThoai>();
  const khoa = new Set<string>();
  return {
    hang, khoa,
    docTrangThai: async () => null,
    giuKhoa: async (p) => { if (khoa.has(p)) return false; khoa.add(p); return true; },
    nhaKhoa: async (p) => { khoa.delete(p); },
    docHoiThoai: async (_p, ids) => new Map(ids.filter((i) => hang.has(i)).map((i) => [i, hang.get(i)!])),
    luuHoiThoai: async (d: DongLuu) => {
      const cu = hang.get(d.conversationId);
      hang.set(d.conversationId, { discordThreadId: null, discordBaoLuc: cu?.discordBaoLuc ?? null, discordDongLuc: null, soCuoc: cu?.soCuoc ?? null, ...d });
    },
    danhDauXuLy: async (_p, ids) => { for (const i of ids) { const h = hang.get(i); if (h && h.trangThai === "cho") h.trangThai = "da_xu_ly"; } },
    dsCho: async () => [...hang.values()].filter((h) => h.trangThai === "cho").sort((a, b) => a.tinKhachLuc.localeCompare(b.tinKhachLuc)),
    ghiBaoLuc: async (_p, id, luc) => { hang.get(id)!.discordBaoLuc = luc; },
    hetHanCho: async () => {},
    ghiSoCuoc: async (_p, id, so) => { hang.get(id)!.soCuoc = so; },
  };
}

function dung(o: { luc?: string; tinLanGet?: (n: number) => TinPancake[]; cheDo?: CauHinh["cheDo"]; nhom?: string; pl?: object; gui?: () => Promise<string>; kho?: ReturnType<typeof khoGia>; dsQuangCao?: unknown; chiKhach?: string[]; convId?: string; tra?: KetQuaTra; guiAnh?: unknown; boQuaNv24h?: boolean; quenTruocMs?: number; batDauMs?: number; choNvMs?: number; hoi?: Partial<HoiThoaiPancake> } = {}) {
  const luc = o.luc ?? lui(180);
  let n = 0;
  const tinNhan = vi.fn(async () => { n += 1; return (o.tinLanGet ? o.tinLanGet(n) : [tinKhach(luc)]); });
  const gui = vi.fn(o.gui ?? (async () => "id"));
  const bao = { daGui: vi.fn(async () => {}), chuyenNguoi: vi.fn(async () => {}), loi: vi.fn(async () => {}), sdt: vi.fn(async () => {}) };
  const soan = vi.fn(async (_l: LuongTra) => o.tra ?? TRA);
  const kho = o.kho ?? khoGia();
  const khieu = o.nhom === "khieu_nai";
  const phanLoai = vi.fn(async () => ({ nhom: (o.nhom ?? "hoi_gia") as never, gap: khieu, tomTat: "hỏi giá CTS20", maMay: "CTS20", ...(o.pl ?? {}) }));
  let dem = 0;
  const chay = (bayGio: Date = NOW) => chayMotLuot({
    pageId: PAGE, tenKenh: "Lọc nhỏ", pancake: { dsHoiThoai: async () => [{ ...hoiThoai, ...(o.convId ? { id: o.convId } : {}), ...o.hoi }], tinNhan, ...(o.dsQuangCao ? { dsQuangCao: o.dsQuangCao } : {}) } as never, gui, kho, ...(o.guiAnh ? { guiAnh: o.guiAnh as never } : {}), phanLoai, soan, bao: bao as never,
    ch: CH({ cheDo: o.cheDo ?? "bat", ...(o.chiKhach ? { chiKhach: new Set(o.chiKhach) } : {}), ...(o.boQuaNv24h ? { boQuaNv24h: true as const } : {}), ...(o.quenTruocMs ? { quenTruocMs: o.quenTruocMs } : {}), ...(o.batDauMs ? { batDauMs: o.batDauMs } : {}), ...(o.choNvMs ? { choNvMs: o.choNvMs } : {}) }), dem: { doc: () => dem, tang: () => { dem += 1; } }, now: () => bayGio, nghi: async () => {},
  });
  return { chay, tinNhan, gui, bao, soan, kho, phanLoai };
}

describe("chayMotLuot", () => {
  it("NV nhắn trong 24 giờ: bot im (nv_dang_xu_ly); đợt thử bỏ luật thì vẫn soạn tin khách MỚI sau NV", async () => {
    const tin = () => [tinKhach(lui(180)), tinNv(lui(3600)), tinKhach(lui(7200))];
    const giu = dung({ tinLanGet: tin });
    await giu.chay();
    expect(giu.soan).not.toHaveBeenCalled();
    const bo = dung({ tinLanGet: tin, boQuaNv24h: true });
    await bo.chay();
    expect(bo.soan).toHaveBeenCalled();
  });

  it("thẻ kèm ảnh (2026-11-30): câu mở → chữ thẻ → tin ảnh (đẩy đủ ảnh trước) ; báo Discord có dòng 🖼; thiếu cửa ảnh → chuyển NV", async () => {
    const tra = { ...TRA, traLoi: "", the: "GN610product", theTin: [1] };
    const guiAnh = { taiAnh: vi.fn(async () => ({ ten: "a.jpg", kieu: "image/jpeg", du: new Uint8Array([1]) })), taiLenAnh: vi.fn(async () => "c1"), guiAnh: vi.fn(async () => "m-anh") };
    const t = dung({ tra, guiAnh });
    await t.chay();
    const chuDaGui = (t.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]);
    // 2026-12-11: câu chào riêng · câu dẫn + chữ thẻ MỘT tin · tin ảnh
    expect(chuDaGui).toHaveLength(2);
    expect(chuDaGui[0]).toMatch(/trợ lý ảo/);
    expect(chuDaGui[1]).toMatch(/^Em gửi (anh\/chị|anh|chị) thông tin ạ\.[\s\S]*GN610/);
    expect(guiAnh.taiLenAnh).toHaveBeenCalledTimes(6);
    expect(guiAnh.guiAnh).toHaveBeenCalledWith("c1", ["c1", "c1", "c1", "c1", "c1", "c1"]);
    expect(JSON.stringify(t.bao.daGui.mock.calls[0])).toContain("🖼 6 ảnh — thẻ GN610product tin 1");
    const k = dung({ tra });
    await k.chay();
    expect(k.gui).not.toHaveBeenCalled();
    expect(k.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ lyDo: "thieu_cua_gui_anh" }));
  });

  it("Pancake AI vừa trả lời khách → bot KHÔNG chen vào (anh Dũng 2026-12-08)", async () => {
    const ai = (luc: string): TinPancake => ({ id: "a9", message: "Dạ CTD50 là dòng máy để bàn…", inserted_at: luc, from: { id: PAGE, ai_generated: true } as never });
    const t = dung({ tinLanGet: () => [ai(lui(170)), tinKhach(lui(180))], chiKhach: ["u1"], convId: `${PAGE}_u1` });
    await t.chay();
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.gui).not.toHaveBeenCalled();
  });

  it("PANCAKE_CHI_KHACH: khách ngoài danh sách bị bỏ hẳn (không phân loại, không gửi); khách trong danh sách vẫn chạy", async () => {
    const ngoai = dung({ chiKhach: ["999999"] });
    await ngoai.chay();
    expect(ngoai.phanLoai).not.toHaveBeenCalled();
    expect(ngoai.gui).not.toHaveBeenCalled();
    const trong = dung({ chiKhach: ["u1"], convId: `${PAGE}_u1` }); // id hội thoại Pancake = <page>_<id khách>
    await trong.chay();
    expect(trong.phanLoai).toHaveBeenCalled();
    expect(trong.gui).toHaveBeenCalled();
  });

  it("tư vấn lọc tổng (kể cả bộ phân loại ghi gấp) → không soạn: thẻ sosanhwh2 (chữ bot + 4 ảnh) RỒI câu chốt kiểu chị Trang (ngân sách, bản vẽ điện nước, SĐT, hotline), báo NV; khách đã có số → không xin số (2026-12-08)", async () => {
    const hoi = (luc: string): TinPancake => ({ ...tinKhach(luc), message: "Tư vấn tôi hệ thống lọc tổng?", original_message: "Tư vấn tôi hệ thống lọc tổng?" });
    const anh = () => ({ taiAnh: vi.fn(async () => ({ ten: "a.jpg", kieu: "image/jpeg", du: new Uint8Array([1]) })), taiLenAnh: vi.fn(async () => "c1"), guiAnh: vi.fn(async () => "m-anh") });
    const ga = anh();
    const t = dung({ tinLanGet: () => [hoi(lui(180))], nhom: "tu_van", pl: { gap: true, maMay: null }, guiAnh: ga });
    await t.chay();
    expect(t.soan).not.toHaveBeenCalled();
    const chu = (t.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]);
    const iThe = chu.findIndex((c) => c.includes("4 giải pháp lọc tổng GE"));
    const iXin = chu.findIndex((c) => c.includes("bản vẽ điện nước"));
    expect(chu.join("\n")).not.toMatch(/số điện thoại|hotline/); // lượt đầu: gửi thông tin trước, chưa xin SĐT (anh Dũng 11/12)
    expect(iThe).toBeGreaterThan(-1);
    expect(iXin).toBeGreaterThan(iThe); // thẻ trước, xin số sau
    expect(chu.join("\n")).not.toMatch(/250 triệu|để lại SĐT để được chuyên gia liên hệ/);
    expect(ga.guiAnh).toHaveBeenCalledWith(expect.any(String), ["c1", "c1", "c1", "c1"]);
    expect(t.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("lượt đầu chưa xin SĐT") }));
    // GWT đã trả lời từ trước (NV 2 ngày trước) → không còn là lượt đầu → xin SĐT như cũ.
    const nvCu: TinPancake = { ...tinNv(lui(2 * 86400)), message: "Dạ em chào anh ạ.", original_message: "Dạ em chào anh ạ." };
    const s = dung({ tinLanGet: () => [hoi(lui(180)), nvCu], nhom: "tu_van", pl: { maMay: null }, guiAnh: anh() });
    await s.chay();
    expect((s.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n")).toContain("bản vẽ điện nước và số điện thoại");
    expect(s.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("thẻ 4 bộ + xin bản vẽ, SĐT") }));
    const so: TinPancake = { ...tinKhach(lui(20 * 86400)), message: "0912 345 678", original_message: "0912 345 678" };
    const nvGiua: TinPancake = { ...tinNv(lui(10 * 86400)), message: "Dạ em ghi nhận ạ.", original_message: "Dạ em ghi nhận ạ." };
    const k = dung({ tinLanGet: () => [hoi(lui(180)), nvGiua, so], nhom: "tu_van", pl: { maMay: null }, guiAnh: anh() });
    await k.chay();
    const chuK = (k.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n");
    expect(chuK).toContain("bản vẽ điện nước");
    expect(chuK).not.toContain("số điện thoại");
    expect(k.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("khách đã để số") }));
  });

  it("lọc tổng: thẻ 4 bộ ĐÃ gửi trong hội thoại → không gửi lại, không báo NV kiểu thẻ; bot soạn theo câu khách (NV Bella GWT 11/12, tag «AI Trả lời sai»)", async () => {
    const hoi = (luc: string): TinPancake => ({ ...tinKhach(luc), message: "Cho mình xin thông tin chi tiết về 4 giải pháp lọc tổng này nhé.", original_message: "Cho mình xin thông tin chi tiết về 4 giải pháp lọc tổng này nhé." });
    const daGui: TinPancake = { ...tinNv(lui(900)), message: `Đây là 4 giải pháp lọc tổng GE bên em ạ. Nhà biệt thự hoặc nhiều người thì phù hợp nhất dòng WH30A hoặc WH30A ECO ạ.${DAU_BOT}`, original_message: undefined };
    const ga = { taiAnh: vi.fn(async () => null), taiLenAnh: vi.fn(async () => "c1"), guiAnh: vi.fn(async () => "m-anh") };
    const t = dung({ tinLanGet: () => [hoi(lui(180)), daGui], nhom: "tu_van", pl: { maMay: null }, guiAnh: ga });
    await t.chay();
    expect(t.soan).toHaveBeenCalledTimes(1);
    const chu = (t.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n");
    expect(chu).not.toContain("4 giải pháp lọc tổng GE bên em");
    expect(ga.guiAnh).not.toHaveBeenCalled();
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("thẻ 4 bộ") }));
  });

  it("lượt đầu (GWT chưa trả lời lần nào) → không xin SĐT; đã có tin GWT trước → xin SĐT (anh Dũng 11/12)", async () => {
    const dau = dung({ tinLanGet: () => [tinKhach(lui(180))] });
    await dau.chay();
    expect((dau.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n")).not.toMatch(/để lại SĐT|hotline/);
    const nvCu: TinPancake = { ...tinNv(lui(2 * 86400)), message: "Dạ em chào anh ạ.", original_message: "Dạ em chào anh ạ." };
    const sau = dung({ tinLanGet: () => [tinKhach(lui(180)), nvCu] });
    await sau.chay();
    expect((sau.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n")).toContain("để lại SĐT");
    // Lượt 2 sau lượt bot đầu ("Dạ …", không giới thiệu lại) → xin SĐT; GWT đã xin rồi → không xin lại.
    const botDau: TinPancake = { ...tinNv(lui(2 * 86400)), message: `Chào anh! Em là trợ lý ảo của máy lọc nước GE ạ.${DAU_BOT}`, original_message: undefined };
    const l2 = dung({ tinLanGet: () => [tinKhach(lui(180)), botDau] });
    await l2.chay();
    expect((l2.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n")).toContain("để lại SĐT");
    const daXin: TinPancake = { ...tinNv(lui(86400 + 3600)), message: `Anh để lại SĐT để chuyên gia bên em gọi lại ạ.${DAU_BOT}`, original_message: undefined };
    const l3 = dung({ tinLanGet: () => [tinKhach(lui(180)), daXin, botDau] });
    await l3.chay();
    expect((l3.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n")).not.toContain("để lại SĐT");
  });

  it("hội thoại lọc tổng (thẻ 4 bộ đã gửi): trần 2 lượt bot/ngày, lượt thứ 3 chuyển NV; hội thoại khác vẫn 3 lượt (anh Dũng 11/12)", async () => {
    const bot = (giay: number, chu: string): TinPancake => ({ ...tinNv(lui(giay)), message: `${chu}${DAU_BOT}`, original_message: undefined });
    const the = "Đây là 4 giải pháp lọc tổng GE bên em ạ. Nhà biệt thự hoặc nhiều người thì phù hợp nhất dòng WH30A ạ.";
    const loc = dung({ tinLanGet: () => [tinKhach(lui(180)), bot(2 * 3600, "Dạ anh cho em hỏi khu vực ạ."), bot(3 * 3600, the)], nhom: "tu_van", pl: { maMay: null } });
    await loc.chay();
    expect(loc.soan).not.toHaveBeenCalled();
    expect(loc.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("qua_2_luot_loc_tong") }));
    const khac = dung({ tinLanGet: () => [tinKhach(lui(180)), bot(2 * 3600, "Dạ anh cho em hỏi ạ."), bot(3 * 3600, "Dạ máy CTS20 ạ.")], nhom: "tu_van", pl: { maMay: null } });
    await khac.chay();
    expect(khac.soan).toHaveBeenCalledTimes(1);
  });

  it("thẻ đã gửi trong 24 giờ: soạn được báo danh sách; model chọn lại thẻ đó → không gửi lặp (còn chữ thì gửi chữ, không chữ thì chuyển NV)", async () => {
    const cat = NOI_DUNG_THE.catalogue[0].chu;
    const daGui: TinPancake = { ...tinNv(lui(3 * 3600)), message: cat, original_message: cat };
    const tin = () => [tinKhach(lui(180)), daGui];
    const coChu = dung({ tinLanGet: tin, boQuaNv24h: true, tra: { ...TRA, the: "catalogue", theTin: [1] } });
    await coChu.chay();
    expect(coChu.soan.mock.calls[0][0].theDaGui).toEqual(["catalogue"]);
    const chu = (coChu.gui.mock.calls as unknown as [string, string][]).map((c) => c[1]).join("\n");
    expect(chu).toContain("CTS20 giá 10 triệu");
    expect(chu).not.toContain(cat.slice(0, 30));
    const rong = dung({ tinLanGet: tin, boQuaNv24h: true, tra: { ...TRA, traLoi: "", the: "catalogue", theTin: [1] } });
    await rong.chay();
    expect(rong.gui).not.toHaveBeenCalled();
    expect(rong.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("không gửi lặp") }));
  });

  it("quảng cáo lọc tổng nhưng khách hỏi chuyện khác (không nhắc lọc tổng) → bot soạn theo câu hỏi, không gửi thẻ cố định (anh Dũng 11/12: «có lọc nước uống hằng ngày ko»)", async () => {
    const bam: TinPancake = { id: "m0", message: "", inserted_at: lui(200), from: { id: "u1" }, attachments: [{ type: "ad_click", ad_id: "120242188095570345" }] };
    const dsQuangCao = vi.fn(async () => [{ id: "120242188095570345", name: "Lọc tổng WH30A", campaign_name: "C1" }]);
    const hoi: TinPancake = { ...tinKhach(lui(180)), message: "có lọc nước uống hằng ngày ko", original_message: "có lọc nước uống hằng ngày ko" };
    const t = dung({ tinLanGet: () => [hoi, bam], dsQuangCao, nhom: "tu_van", pl: { maMay: null } });
    await t.chay();
    expect(t.soan).toHaveBeenCalledTimes(1);
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalledWith(expect.objectContaining({ lyDo: expect.stringContaining("thẻ 4 bộ") }));
  });

  it("khách tự gõ có nhắc lọc tổng (không phải câu mẫu quảng cáo) → soạn theo câu hỏi, không gửi thẻ cố định (anh Dũng 11/12)", async () => {
    const go: TinPancake = { ...tinKhach(lui(180)), message: "lọc tổng có uống được không", original_message: "lọc tổng có uống được không" };
    const k = dung({ tinLanGet: () => [go], nhom: "tu_van", pl: { maMay: null } });
    await k.chay();
    expect(k.soan).toHaveBeenCalledTimes(1);
  });

  it("khách bấm quảng cáo → soạn nhận quangCao kèm tên + chiến dịch (tra 1 lần); không có ad_click → không có", async () => {
    const bam: TinPancake = { id: "m0", message: "", inserted_at: lui(200), from: { id: "u1" }, attachments: [{ type: "ad_click", ad_id: "120250714256660345" }] };
    const dsQuangCao = vi.fn(async () => [{ id: "120250714256660345", name: "260828-Engage-CTD50-Người dùng", campaign_name: "C1" }]);
    const t = dung({ tinLanGet: () => [tinKhach(lui(180)), bam], dsQuangCao });
    await t.chay();
    expect(t.soan.mock.calls[0][0].quangCao).toEqual({ adId: "120250714256660345", ten: "260828-Engage-CTD50-Người dùng", chienDich: "C1" });
    expect(dsQuangCao).toHaveBeenCalledTimes(1);
    const k = dung();
    await k.chay();
    expect(k.soan.mock.calls[0][0].quangCao).toBeNull();
  });

  it("khách để lại SĐT → báo Discord 1 lần (không kèm số); lượt sau cùng khối không báo lại", async () => {
    const coSo = (luc: string): TinPancake => ({ ...tinKhach(luc), id: "m9", message: "tư vấn giúp em 0912 345 678", original_message: "tư vấn giúp em 0912 345 678" });
    const t = dung({ tinLanGet: () => [coSo(lui(180))] });
    await t.chay();
    expect(t.bao.sdt).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(t.bao.sdt.mock.calls[0])).not.toContain("345");
    t.kho.hang.get("c1")!.tinKhachLuc = lui(200); // lượt sau: khối có thêm tin, mảnh đã lưu vẫn trong khối
    t.kho.hang.get("c1")!.trangThai = "cho";
    await t.chay(new Date(NOW.getTime() + 1000));
    expect(t.bao.sdt).toHaveBeenCalledTimes(1);
  });
  it("tin không có SĐT → không báo SĐT", async () => {
    const t = dung();
    await t.chay();
    expect(t.bao.sdt).not.toHaveBeenCalled();
  });
  it("(a) hỏi giá, khách yên 3 phút, bat → gửi đủ tin, báo 1 lần, ghiBaoLuc 1 lần", async () => {
    const t = dung();
    const ghi = vi.spyOn(t.kho, "ghiBaoLuc");
    const r = await t.chay();
    expect(r).toMatchObject({ viec: "xong", gui: 1, thu: 0, chuyen: 0 });
    expect(r.chiTiet).toMatchObject([{ cid: "c1", loai: "gui", khach: "CTS20 giá bao nhiêu?" }]);
    expect(r.chiTiet![0].tin).toHaveLength(2); // câu chào · nội dung (2 đoạn gom một tin) — anh Dũng 2026-12-11
    expect(t.gui).toHaveBeenCalledTimes(2);
    for (const c of t.gui.mock.calls) expect((c as unknown as string[])[1]).toMatch(/⁣$/);
    expect(t.bao.daGui).toHaveBeenCalledTimes(1);
    expect(ghi).toHaveBeenCalledTimes(1);
    expect(t.kho.hang.get("c1")!.trangThai).toBe("da_xu_ly");
    expect(t.kho.khoa.size).toBe(0);
  });

  it("(b) lần GET thứ hai có tin NV mới hơn → không gửi, không báo", async () => {
    const t = dung({ tinLanGet: (n) => (n >= 3 ? [tinNv(lui(10)), tinKhach(lui(180))] : [tinKhach(lui(180))]) });
    const r = await t.chay();
    expect(r.gui).toBe(0);
    expect(t.gui).not.toHaveBeenCalled();
    expect(t.bao.daGui).not.toHaveBeenCalled();
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalled();
  });

  it("(c) khách gõ 20 giây trước → chưa xử lý lượt này (bot đợi khách yên 30 giây)", async () => {
    const t = dung({ luc: lui(20) });
    const r = await t.chay();
    expect(r).toMatchObject({ viec: "xong", gui: 0, chuyen: 0 });
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.gui).not.toHaveBeenCalled();
    expect(t.kho.hang.get("c1")!.trangThai).toBe("cho");
  });

  it("(d) khieu_nai → chuyenNguoi 1 lần, lượt sau cùng tinKhachLuc không báo lại", async () => {
    const t = dung({ nhom: "khieu_nai" });
    const r1 = await t.chay();
    expect(r1.chuyen).toBe(1);
    expect(r1.chiTiet).toMatchObject([{ cid: "c1", loai: "chuyen", lyDo: r1.lyDoChuyen![0] }]);
    expect((await t.chay()).chuyen).toBe(0);
    expect(t.bao.chuyenNguoi).toHaveBeenCalledTimes(1);
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.gui).not.toHaveBeenCalled();
  });

  it("NV đã trả lời mà khách khiếu nại → vẫn báo 🔴 một lần, không soạn/gửi (anh Dũng 09/12)", async () => {
    const t = dung({ nhom: "khieu_nai", hoi: { last_sent_by: { id: "a1", admin_id: "ad1", name: "NV" } }, tinLanGet: () => [tinNv(lui(30)), tinKhach(lui(120))] });
    const r1 = await t.chay();
    expect(r1.chuyen).toBe(1);
    expect(t.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ khieuNai: true, lyDo: expect.stringMatching(/trả lời — báo để theo dõi khiếu nại/) }));
    expect(t.kho.hang.get("c1")!.trangThai).toBe("da_xu_ly");
    expect((await t.chay()).chuyen).toBe(0); // cùng tin khách: không báo lại
    expect(t.phanLoai).toHaveBeenCalledTimes(1);
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.gui).not.toHaveBeenCalled();
  });

  it("NV đã trả lời, khách chỉ hỏi giá → phân loại nhưng không báo", async () => {
    const t = dung({ hoi: { last_sent_by: { id: "a1", admin_id: "ad1", name: "NV" } }, tinLanGet: () => [tinNv(lui(30)), tinKhach(lui(120))] });
    const r = await t.chay();
    expect(r).toMatchObject({ phanLoai: 1, chuyen: 0, gui: 0 });
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalled();
  });

  it("NV đã trả lời tin khách hơn 1 ngày trước → không phân loại lại", async () => {
    const t = dung({ nhom: "khieu_nai", hoi: { last_sent_by: { id: "a1", admin_id: "ad1", name: "NV" } }, tinLanGet: () => [tinNv(lui(30)), tinKhach(lui(2 * 86400))] });
    expect((await t.chay()).phanLoai).toBe(0);
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalled();
  });

  it("(e) thu → không gửi khách, bao.daGui({thu:true}) 1 lần", async () => {
    const t = dung({ cheDo: "thu" });
    const r = await t.chay();
    expect(r).toMatchObject({ gui: 0, thu: 1 });
    expect(r.chiTiet).toMatchObject([{ cid: "c1", loai: "thu", khach: "CTS20 giá bao nhiêu?" }]);
    expect(t.gui).not.toHaveBeenCalled();
    expect(t.bao.daGui).toHaveBeenCalledTimes(1);
    expect(t.bao.daGui.mock.calls[0]).toMatchObject([{ thu: true, khach: "CTS20 giá bao nhiêu?", tag: "POU - Tư vấn" }]);
  });

  it("(f) tin khách 45 phút trước → boQuaCu=1, không báo, không gửi", async () => {
    const t = dung({ luc: lui(45 * 60) });
    const r = await t.chay();
    expect(r.boQuaCu).toBe(1);
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.bao.daGui).not.toHaveBeenCalled();
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalled();
  });

  it("(g) gửi tin đầu hỏng → bao.loi 1 lần, không thử lại", async () => {
    const t = dung({ gui: async () => { throw new Error("GUI_KHACH_HTTP_500"); } });
    const r = await t.chay();
    expect(t.gui).toHaveBeenCalledTimes(1);
    expect(t.bao.loi).toHaveBeenCalledTimes(1);
    expect(t.bao.daGui).not.toHaveBeenCalled();
    expect(r.gui).toBe(0);
  });

  it("gửi đứt giữa chừng: log ghi tin đã tới khách + phần chưa gửi (2026-12-08)", async () => {
    let n = 0;
    const tra = { ...TRA, traLoi: `${"Máy CTS20 lọc RO. ".repeat(105)}\n\nBảo hành 12 tháng.` }; // quá trần tin → 2 tin
    const t = dung({ tra, gui: async () => { n += 1; if (n > 1) throw new Error("GUI_KHACH_MANG"); return "id"; } });
    const r = await t.chay();
    const ct = r.chiTiet![0];
    expect(ct).toMatchObject({ loai: "gui", loi: "GUI_KHACH_MANG" });
    expect(ct.tin).toHaveLength(1);
    expect(ct.chuaGui!.length).toBeGreaterThan(0);
    expect(ct.chuaGui!.join("\n")).toContain("Bảo hành 12 tháng");
  });

  it("NV vào giữa chuỗi tin bot → bot dừng, không báo lỗi (đo 2026-12-08 18:55: gửi xen kẽ với NV)", async () => {
    let daGui = 0;
    const t = dung({
      tra: { ...TRA, traLoi: `${"Máy CTS20 lọc RO. ".repeat(105)}\n\nBảo hành 12 tháng.` }, // quá trần tin → 2 tin
      gui: async () => { daGui += 1; return "id"; },
      tinLanGet: () => (daGui >= 1 ? [tinNv(lui(1)), tinKhach(lui(180))] : [tinKhach(lui(180))]),
    });
    const r = await t.chay();
    expect(t.gui).toHaveBeenCalledTimes(1);
    expect(t.bao.loi).not.toHaveBeenCalled();
    expect(r.chiTiet![0]).toMatchObject({ loai: "gui", loi: "NV_VAO_GIUA" });
  });

  it("kênh chỉ ghi nhận (không nằm trong trangGui, anh Dũng 08/12): phân loại + báo nhóm, KHÔNG soạn/gửi, chạy cả giờ làm", async () => {
    const t = dung({ luc: "2026-11-25T02:57:00.000Z" }); // khách nhắn 09:57 VN
    const ch = CH({ trangGui: new Set(["KHAC"]) });
    const chay = (bayGio: Date) => chayMotLuot({
      pageId: PAGE, tenKenh: "Zalo Care", pancake: { dsHoiThoai: async () => [hoiThoai], tinNhan: t.tinNhan } as never, gui: t.gui, kho: t.kho,
      phanLoai: t.phanLoai, soan: t.soan, bao: t.bao as never, ch, dem: { doc: () => 0, tang() {} }, now: () => bayGio, nghi: async () => {},
    });
    const r = await chay(new Date("2026-11-25T03:00:00.000Z")); // 10:00 VN, giờ làm — kênh chỉ ghi vẫn chạy
    expect(r.viec).toBe("xong");
    expect(t.phanLoai).toHaveBeenCalled();
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.gui).not.toHaveBeenCalled();
    expect(t.bao.chuyenNguoi).toHaveBeenCalledWith(expect.objectContaining({ kenh: "Zalo Care", lyDo: expect.stringMatching(/chỉ ghi nhận/) }));
    expect(r.chuyen).toBe(1);
    await chay(new Date("2026-11-25T03:01:00.000Z"));
    expect(t.bao.chuyenNguoi).toHaveBeenCalledTimes(1); // báo một lần mỗi lượt tin khách
  });

  it("NV trả lời sau khi pha A ghi tin chờ → bot soạn câu MẪU báo Discord, KHÔNG gửi khách, không tính lượt ngày (anh Dũng 08/12)", async () => {
    const t = dung({ tinLanGet: (n) => (n === 1 ? [tinKhach(lui(180))] : [tinNv(lui(100)), tinKhach(lui(180))]) });
    const r = await t.chay();
    expect(t.soan).toHaveBeenCalledTimes(1);
    expect(t.gui).not.toHaveBeenCalled();
    expect(t.bao.daGui).toHaveBeenCalledWith(expect.objectContaining({ mau: true, thu: true }));
    expect(t.bao.chuyenNguoi).not.toHaveBeenCalled();
    expect(r.chiTiet?.[0].loai).toBe("mau");
    expect(t.kho.hang.get("c1")?.trangThai).toBe("da_xu_ly");
  });

  it("bot xem ảnh (anh Dũng 09/12): ảnh GWT gửi ≤ 24 giờ trước tin khách + ảnh khách → soạn nhận ảnh; MẪU vẫn soạn khi khách gửi ảnh", async () => {
    const anh = (id: string, url: string) => ({ type: "photo", url, id });
    const kh: TinPancake = { ...tinKhach(lui(180)), attachments: [anh("k", "https://content.pancake.vn/kh.jpg")] };
    const nvAnh: TinPancake = { ...tinNv(lui(3000)), id: "m3", message: "", original_message: "", attachments: [anh("g", "https://content.pancake.vn/sale.jpg"), anh("x", "https://la.example/x.jpg")] };
    const nvCu: TinPancake = { ...tinNv(lui(2 * 86_400)), id: "m4", message: "", original_message: "", attachments: [anh("c", "https://content.pancake.vn/cu.jpg")] };
    const t = dung({ tinLanGet: (n) => (n === 1 ? [kh, nvAnh, nvCu] : [tinNv(lui(100)), kh, nvAnh, nvCu]) });
    const r = await t.chay();
    expect(t.soan).toHaveBeenCalledTimes(1);
    expect(t.soan.mock.calls[0][0].anh).toEqual([
      { nguoi: "GWT", url: "https://content.pancake.vn/sale.jpg" }, { nguoi: "Khách", url: "https://content.pancake.vn/kh.jpg" },
    ]);
    expect(r.chiTiet?.[0].loai).toBe("mau");
  });

  it("ca NV (giờ làm + choNvMs): vẫn phân loại; tin chờ < choNvMs bot im; quá choNvMs không NV trả lời → bot trả lời dù NV nhắn trong 24 giờ", async () => {
    const sang = new Date("2026-11-25T03:00:00.000Z"); // 10:00 VN, giờ làm
    const truoc = (phut: number) => new Date(sang.getTime() - phut * 60_000).toISOString();
    const som = dung({ tinLanGet: () => [tinKhach(truoc(5)), tinNv(truoc(120))], choNvMs: 10 * 60_000 });
    expect((await som.chay(sang)).viec).toBe("xong");
    expect(som.phanLoai).toHaveBeenCalled();
    expect(som.soan).not.toHaveBeenCalled();
    const lau = dung({ tinLanGet: () => [tinKhach(truoc(11)), tinNv(truoc(120))], choNvMs: 10 * 60_000 });
    await lau.chay(sang);
    expect(lau.gui).toHaveBeenCalled();
  });

  it("tat → không đọc gì; ngoài khung giờ bot → ngoai_gio", async () => {
    const t = dung({ cheDo: "tat" });
    expect((await t.chay()).viec).toBe("tat");
    expect(t.tinNhan).not.toHaveBeenCalled();
    const sang = await chayMotLuot({
      pageId: PAGE, tenKenh: "k", pancake: {} as never, kho: khoGia(), phanLoai: vi.fn(), soan: vi.fn(), bao: {} as never,
      ch: CH(), dem: { doc: () => 0, tang() {} }, now: () => new Date("2026-11-25T03:00:00.000Z"), // 10:00 VN, giờ làm
    });
    expect(sang.viec).toBe("ngoai_gio");
  });

  const khach = (id: string, text: string, luc: string): TinPancake => ({ id, message: text, original_message: text, inserted_at: luc, from: { id: "u1", name: "Hùng" } });
  const botTin = (luc: string): TinPancake => ({
    id: "b1", message: "Chào anh! Em là trợ lý ảo của máy lọc nước GE ạ.⁣", inserted_at: luc, from: { id: PAGE },
  });
  const dongCu = (tinKhachLuc: string, soCuoc: DongHoiThoai["soCuoc"], baoLuc: string | null): DongHoiThoai => ({
    pageId: PAGE, conversationId: "c1", tenKhach: "Hùng", tinKhach: "cũ", tinKhachLuc, coSdt: false, nhom: "hoi_gia", gap: false,
    tomTat: "x", maMay: null, phanLoaiLuc: tinKhachLuc, trangThai: "cho", discordThreadId: null, discordBaoLuc: baoLuc, discordDongLuc: null, soCuoc,
  });
  const SO = { nhu_cau: "hỏi CTS20", da_xong: ["đã báo giá"], con_mo: [], xung_ho: { goi: "chị", xung: "em" } } as const;

  it("khối tin cắt tại tin bot: hai mảnh mới chưa yên → chờ; yên rồi → chỉ hỏi mảnh mới, giữ sổ + xưng hô, không giới thiệu lại", async () => {
    const kho = khoGia();
    kho.hang.set("c1", dongCu(lui(3720), SO as never, lui(3590)));
    const tin = [khach("k3", "CTS20 bao tiền?", lui(10)), khach("k2", "máy nào hợp nhà 4 người", lui(60)), botTin(lui(3600)), khach("k1", "chào shop", lui(3720))];
    const t = dung({ kho, tinLanGet: () => tin });
    const r1 = await t.chay();
    expect(r1.gui).toBe(0);
    expect(t.soan).not.toHaveBeenCalled();
    const r2 = await t.chay(new Date(NOW.getTime() + 100_000));
    expect(r2.gui).toBe(1);
    const l = t.soan.mock.calls[0][0] as { cauHoi: string; soCuoc: unknown };
    expect(l.cauHoi).toBe("máy nào hợp nhà 4 người\nCTS20 bao tiền?");
    expect(l.soCuoc).toMatchObject({ nhu_cau: "hỏi CTS20" });
    const dau = (t.gui.mock.calls[0] as unknown as string[])[1];
    expect(dau).toMatch(/^Dạ chị/);
    expect(dau).not.toContain("trợ lý ảo");
  });

  it("PANCAKE_BAT_DAU: tin khách gửi trước mốc bật → không soạn, không báo; gửi sau mốc → soạn", async () => {
    const truoc = dung({ luc: lui(180), batDauMs: NOW.getTime() - 120_000 });
    await truoc.chay();
    expect(truoc.soan).not.toHaveBeenCalled();
    expect(truoc.bao.chuyenNguoi).not.toHaveBeenCalled();
    const sau = dung({ luc: lui(180), batDauMs: NOW.getTime() - 300_000 });
    await sau.chay();
    expect(sau.soan).toHaveBeenCalled();
  });

  it("đợt thử PANCAKE_QUEN_TRUOC: tin + sổ trước mốc bị bỏ → bot gặp lại như khách mới (chào, không sổ, không lịch sử cũ)", async () => {
    const tin = () => [khach("k2", "giá bao nhiêu", lui(180)), botTin(lui(3600)), khach("k1", "hỏi CTS20 cũ", lui(3720))];
    const chay = async (quenTruocMs?: number) => {
      const kho = khoGia();
      kho.hang.set("c1", dongCu(lui(3720), SO as never, lui(3590)));
      const t = dung({ kho, tinLanGet: tin, ...(quenTruocMs ? { quenTruocMs } : {}) });
      await t.chay();
      return { l: t.soan.mock.calls[0][0] as LuongTra, dau: (t.gui.mock.calls[0] as unknown as string[])[1] };
    };
    const quen = await chay(NOW.getTime() - 1800_000);
    expect(quen.l.soCuoc).toBeNull();
    expect(quen.l.lichSu.join("\n")).not.toContain("hỏi CTS20 cũ");
    expect(quen.dau).toContain("trợ lý ảo");
    const nho = await chay();
    expect(nho.l.soCuoc).toMatchObject({ nhu_cau: "hỏi CTS20" });
  });

  it("khách quay lại sau 8 ngày, hai mảnh qua hai lượt → vẫn dùng sổ cũ (anh Dũng 08/12: lưu lại, đọc hết)", async () => {
    const kho = khoGia();
    const tam = 8 * 86400;
    kho.hang.set("c1", dongCu(lui(260), SO as never, null)); // mảnh đầu của chính khối, lượt trước ghi
    const tin = [khach("k3", "còn hàng không", lui(200)), khach("k2", "chào shop", lui(260)), botTin(lui(tam)), khach("k0", "hỏi cũ", lui(tam + 3600))];
    const t = dung({ kho, tinLanGet: () => tin });
    await t.chay();
    expect((t.soan.mock.calls[0][0] as { soCuoc: unknown }).soCuoc).toMatchObject({ nhu_cau: "hỏi CTS20" });
  });

  it("ghiSoCuoc hỏng sau khi gửi → dòng vẫn đóng, lượt sau không gửi lại", async () => {
    const kho = khoGia();
    kho.ghiSoCuoc = async () => { throw new Error("kho_pancake_ghi_so_cuoc"); };
    const ghi = vi.spyOn(kho, "ghiBaoLuc");
    const dd = vi.spyOn(kho, "danhDauXuLy");
    const t = dung({ kho });
    t.soan.mockResolvedValue({ ...TRA, soCuoc: { nhu_cau: "hỏi giá", da_xong: [], con_mo: [] } });
    const r1 = await t.chay();
    expect(r1.gui).toBe(1);
    expect(ghi).toHaveBeenCalled();
    expect(dd).toHaveBeenCalled();
    expect(kho.hang.get("c1")!.trangThai).toBe("da_xu_ly");
    const gui1 = t.gui.mock.calls.length;
    expect((await t.chay()).gui).toBe(0);
    expect(t.gui.mock.calls.length).toBe(gui1);
  });

  it("bot đã trả lời sau tin khách ngay ở lần GET đầu → không soạn", async () => {
    const t = dung({ tinLanGet: (n) => (n >= 2 ? [botTin(lui(20)), tinKhach(lui(180))] : [tinKhach(lui(180))]) });
    await t.chay();
    expect(t.soan).not.toHaveBeenCalled();
    expect(t.gui).not.toHaveBeenCalled();
  });

  it("mã lỗi toàn chữ số (như SĐT) thành mã chung", async () => {
    const t = dung({ gui: async () => { throw Object.assign(new Error("x"), { code: "1234567" }); } });
    await t.chay();
    expect(t.bao.loi.mock.calls[0]).toMatchObject([{ ma: "GUI_THE_LOI" }]); // gửi đi qua guiThe (2026-11-30): mã lạ → mã chung của cửa gửi
    const t2 = dung();
    t2.kho.docTrangThai = async () => { throw new Error("1234567"); };
    expect(await t2.chay()).toMatchObject({ viec: "loi", loi: "LOI_KHONG_RO" });
  });

  it("đoán giới từ tên: nam + Hùng → 'Chào anh Hùng!', soan nhận xưng hô mặc định; sổ không lưu đoán", async () => {
    const t = dung({ pl: { gioi: "nam", tenGoi: "Hùng" } });
    t.soan.mockResolvedValue({ ...TRA, xungHo: { goi: "anh", xung: "em" } });
    await t.chay();
    const l = t.soan.mock.calls[0][0] as { soCuoc: unknown; xungHoMacDinh: unknown };
    expect(l.soCuoc).toBeNull(); // chưa có sổ thì vẫn báo "chưa có sổ", đoán chỉ là xưng hô mặc định
    expect(l.xungHoMacDinh).toEqual({ goi: "anh", xung: "em" });
    expect((t.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Chào anh Hùng! Em là trợ lý ảo/);
    const so = t.kho.hang.get("c1")!.soCuoc;
    expect(so?.xung_ho).toBeUndefined();
    expect(so?.doan).toEqual({ gioi: "nam", ten: "Hùng" });
  });

  it("không rõ giới → 'Chào anh/chị!' không tên; xưng hô đã học (cô) thắng đoán nam", async () => {
    const t0 = dung({ pl: { gioi: "khong_ro", tenGoi: null } });
    await t0.chay();
    expect((t0.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Chào anh\/chị! Em là/);

    const kho = khoGia();
    kho.hang.set("c1", dongCu(lui(3720), { ...SO, xung_ho: { goi: "cô", xung: "chau" } } as never, null));
    const bot2: TinPancake = { id: "b2", message: "Dạ ạ⁣", inserted_at: lui(3600), from: { id: PAGE } };
    const tin = [khach("k2", "CTS20 giá?", lui(180)), bot2, khach("k0", "chào", lui(3720))];
    const t = dung({ kho, tinLanGet: () => tin, pl: { gioi: "nam", tenGoi: "Hùng" } });
    await t.chay();
    expect((t.soan.mock.calls[0][0] as { soCuoc: { xung_ho: unknown } }).soCuoc.xung_ho).toEqual({ goi: "cô", xung: "chau" });
    expect((t.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Chào cô! Cháu là/); // cô lệch giới đoán nam → bỏ tên
  });

  // Hai lượt chạy thật: lượt 1 phân loại + gửi; lượt 2 có tin khách mới sau tin bot, bộ phân loại không còn đoán được → phải lấy từ sổ.
  async function haiLuot(traLuot2: Partial<KetQuaTra>) {
    const t = dung({ pl: { gioi: "nam", tenGoi: "Hùng" } });
    t.soan.mockResolvedValue({ ...TRA, xungHo: { goi: "anh", xung: "em" } });
    await t.chay();
    const botLuc = NOW.toISOString();
    const ngay2 = new Date(NOW.getTime() + 3600_000);
    const luc2 = new Date(ngay2.getTime() - 180_000).toISOString();
    const tin = [khach("k2", "CTS30 giá sao", luc2), botTin(botLuc), khach("k1", "CTS20 giá bao nhiêu?", lui(180))];
    t.phanLoai.mockResolvedValue({ nhom: "hoi_gia" as never, gap: false, tomTat: "x", maMay: null, gioi: "khong_ro", tenGoi: null } as never);
    t.tinNhan.mockImplementation(async () => tin);
    t.soan.mockResolvedValue({ ...TRA, ...traLuot2 });
    t.gui.mockClear();
    await t.chay(ngay2);
    return t;
  }
  it("hai lượt: lượt 1 ghi doan (không ghi xung_ho do GPT lặp), lượt 2 vẫn 'Dạ anh Hùng,'", async () => {
    const t = await haiLuot({ xungHo: { goi: "anh", xung: "em" } });
    expect((t.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Dạ anh Hùng, /);
    const so = t.kho.hang.get("c1")!.soCuoc;
    expect(so?.xung_ho).toBeUndefined();
    expect(so?.doan).toEqual({ gioi: "nam", ten: "Hùng" });
  });
  it("hai lượt: khách nói 'chị' → xung_ho học được, thắng đoán; tên lệch giới bị bỏ", async () => {
    const t = await haiLuot({ xungHo: { goi: "chị", xung: "em" } });
    expect((t.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Dạ chị, /);
    expect(t.kho.hang.get("c1")!.soCuoc?.xung_ho).toEqual({ goi: "chị", xung: "em" });
  });

  it("khong_ro + tên Linh + GPT 'anh/chị' → 'Chào anh/chị!' không tên, không học xung_ho", async () => {
    const t = dung({ pl: { gioi: "khong_ro", tenGoi: "Linh" } });
    t.soan.mockResolvedValue({ ...TRA, xungHo: { goi: "anh/chị", xung: "em" } });
    await t.chay();
    expect((t.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Chào anh\/chị! Em là/);
    expect(t.kho.hang.get("c1")!.soCuoc?.xung_ho).toBeUndefined();
  });
  it("đoán nam Hùng + GPT 'anh/chị' ở lượt sau → 'Dạ anh Hùng,'; doan GPT bịa bị bỏ", async () => {
    const t = await haiLuot({ xungHo: { goi: "anh/chị", xung: "em" }, soCuoc: { nhu_cau: "x", da_xong: [], con_mo: [], doan: { gioi: "nu", ten: "Bịa" } } as never });
    expect((t.gui.mock.calls[0] as unknown as string[])[1]).toMatch(/^Dạ anh Hùng, /);
    const so = t.kho.hang.get("c1")!.soCuoc;
    expect(so?.xung_ho).toBeUndefined();
    expect(so?.doan).toEqual({ gioi: "nam", ten: "Hùng" });
  });
});

describe("hetHanCho chỉ gọi khi có dòng chờ quá 7 ngày (18/12: bỏ PATCH rỗng mỗi lượt)", () => {
  const dongCho = (id: string, giay: number, baoLuc: string | null): DongHoiThoai => ({
    pageId: PAGE, conversationId: id, tenKhach: "Hùng", tinKhach: "cũ", tinKhachLuc: lui(giay), coSdt: false, nhom: "hoi_gia", gap: false,
    tomTat: "x", maMay: null, phanLoaiLuc: lui(giay), trangThai: "cho", discordThreadId: null, discordBaoLuc: baoLuc, discordDongLuc: null, soCuoc: null,
  });

  it("không có dòng chờ nào quá 7 ngày → KHÔNG gọi hetHanCho", async () => {
    const kho = khoGia();
    const het = vi.spyOn(kho, "hetHanCho");
    kho.hang.set("c8", dongCho("c8", 6 * 86400, lui(6 * 86400 - 60))); // 6 ngày, đã báo → vòng B bỏ qua, vẫn 'cho'
    const r = await dung({ kho }).chay();
    expect(r.viec).toBe("xong");
    expect(het).not.toHaveBeenCalled();
  });

  it("có dòng chờ quá 7 ngày (đã báo nên vòng B bỏ qua) → gọi hetHanCho đúng mốc now - 7 ngày", async () => {
    const kho = khoGia();
    const het = vi.spyOn(kho, "hetHanCho");
    kho.hang.set("c9", dongCho("c9", 8 * 86400, lui(8 * 86400 - 60)));
    await dung({ kho }).chay();
    expect(het).toHaveBeenCalledTimes(1);
    expect(het).toHaveBeenCalledWith(PAGE, new Date(NOW.getTime() - 7 * 86_400_000));
  });
});
