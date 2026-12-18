/** Một lượt bot Pancake cho một page (spec §5 bước 0–10). Hai pha như bot cũ: A đọc + phân loại, B soạn + gửi. KHÔNG ném. */
import type { taoBao } from "./bao.ts";
import { chanSauSoan, chanTruocSoan, laCauMauLocTong, laTuVanLocTong, THE_LOC_TONG, xinSoLocTong, goiYTag } from "./cong.ts";
import { trongGioBot, type CauHinh } from "./cau-hinh.ts";
import { anPii, coSdt } from "./an-pii.ts";
import type { PancakeClient, TinPancake } from "./doc.ts";
import { chiaNhom, dungTinGui, kieuMo } from "./dung-tin.ts";
import type { DongHoiThoai, KhoPancake } from "./kho.ts";
import { anhCua, dangCho, ganAnhBot, laKhach, laNhanVien, laTinBot, lichSuHoiThoai, tinKhachDangCho, TOI_DA_ANH, TRAN_DUNG_SO } from "./loc.ts";
import type { Gioi, PhanLoai } from "./phan-loai.ts";
import { chuanSoCuoc, type DoanTen, type SoCuoc, type XungHo } from "./so-cuoc.ts";
import type { KetQuaTra, LuongTra } from "./tu-tra.ts";
import { daGuiThe, THE_TRA_LOI, theKem } from "./the-tra-loi.ts";
import { NGUON as LINK_PANCAKE } from "./tai-anh.ts";
import { CHO_GIUA_TIN_MS, dungMucGuiThe, gopChu, guiThe, NV_VAO_GIUA, type MucGui, type PhuThuocGuiThe } from "./gui-the.ts";
import { quangCaoTrongTin, type QuangCao } from "./quang-cao.ts";

export interface KetQua {
  viec: "bo_qua_khoa" | "ngoai_gio" | "tat" | "xong" | "loi";
  phanLoai: number; gui: number; thu: number; chuyen: number; boQuaCu: number; loi?: string;
  /** Lý do chuyển người của lượt (mã/ý ngắn của bot, không chữ khách) — để đọc log mà không phải mở Discord. */
  lyDoChuyen?: string[];
  /** Từng hội thoại bot đã gửi / soạn thử / chuyển NV trong lượt — chữ khách và tin bot đã qua anPii, để đọc log trên máy chạy bot. */
  chiTiet?: { cid: string; loai: "gui" | "thu" | "mau" | "chuyen"; khach: string; tin?: string[]; lyDo?: string; loi?: string; chuaGui?: string[] }[];
}
export interface PhuThuocLuot {
  pageId: string; tenKenh: string;
  pancake: Pick<PancakeClient, "dsHoiThoai" | "tinNhan"> & Partial<Pick<PancakeClient, "dsQuangCao">>; // vắng dsQuangCao = không có tên quảng cáo
  gui?: (cid: string, msg: string) => Promise<string>; // cửa gửi duy nhất (gui-khach.ts) do bên gọi tiêm vào
  /** Gửi thẻ kèm ảnh (2026-11-30): tải ảnh CDN Pancake + đẩy lên page + gửi tin ảnh. Vắng mà bot chọn thẻ có ảnh → chuyển NV. */
  guiAnh?: Pick<PhuThuocGuiThe, "taiAnh" | "taiLenAnh" | "guiAnh">;
  kho: KhoPancake;
  phanLoai: (tin: string, coSdt: boolean, lichSu: string[], tenKhach?: string | null) => Promise<PhanLoai>;
  soan: (l: LuongTra) => Promise<KetQuaTra>;
  bao: ReturnType<typeof taoBao>;
  ch: CauHinh;
  dem: { doc(): number; tang(): void }; // số hội thoại bot đã gửi hôm nay
  now: () => Date;
  nghi?: (ms: number) => Promise<unknown>;
}

const PHUT = 60_000;
const NGAY = 86_400_000;
const YEN_MS = 30_000; // anh Dũng chốt 08/12: 2 phút → 30 giây (NV trả lời trong ~30s–2,5 phút, bot đợi 2 phút thì luôn đến sau)
const YEN_TRAN_MS = 300_000;
const CHI_GHI = "chỉ ghi nhận — kênh này bot không trả lời, NV xử lý";
/** Câu dẫn trước tin thẻ (bot chọn thẻ mà không viết gì thêm vẫn cần một câu mở có xưng hô). */
const CAU_DAN_THE = "Em gửi anh/chị thông tin ạ."; // có xưng hô (anh Dũng 2026-12-03); dungTinGui đổi "anh/chị" theo cách gọi đã biết
const CU_MS = 30 * PHUT;
const TOI_DA_GUI = 5;
const TOI_DA_LOI_GUI = 3;
const TOI_DA_TRANG = 5;
const TOI_DA_LUOT_NGAY_CHO_MOT_HOI_THOAI = 600_000; // tin bot cách nhau > 10 phút = lượt khác

// Mã lỗi ngắn, không kèm URL/token: chỉ nhận chuỗi chữ-số-gạch dưới.
const maSach = (m: unknown) => (typeof m === "string" && /^[A-Za-z][A-Za-z0-9_]{2,63}$/.test(m) ? m : "LOI_KHONG_RO");
const maLoi = (e: unknown) => maSach(e instanceof Error ? e.message : "");
/** Khối tin khách đang chờ, cắt tại tin bot mới nhất / mốc đã báo (tinKhachDangCho bỏ qua tin bot chứ không dừng ở đó). */
const khoiCho = (tin: TinPancake[], pageId: string, baoLuc: string | null | undefined, batDauMs = -Infinity) => {
  const moc = Math.max(baoLuc ? Date.parse(baoLuc) : -Infinity, batDauMs, ...tin.filter(laTinBot).map((t) => Date.parse(t.inserted_at)).filter(Number.isFinite));
  return tinKhachDangCho(tin, pageId, undefined, Number.isFinite(moc) ? iso(moc) : undefined);
};
const ngayVn = (ms: number) => Math.floor((ms + 7 * 3600_000) / NGAY);
const iso = (ms: number) => new Date(ms).toISOString();

// Tên gọi chỉ đi kèm khi cách gọi rõ và không lệch giới đoán được; "anh/chị", bác, em… → không tên.
const HOP: Record<string, readonly string[]> = { nam: ["anh", "chú", "ông"], nu: ["chị"], khong_ro: ["anh", "chị", "cô", "chú", "bác", "ông", "bà", "em"] };
const tenHopGioi = (doan: DoanTen | undefined, goi: string | undefined) => (doan?.ten && goi && HOP[doan.gioi].includes(goi) ? doan.ten : null);

export async function chayMotLuot(p: PhuThuocLuot): Promise<KetQua> {
  const kq: KetQua = { viec: "xong", phanLoai: 0, gui: 0, thu: 0, chuyen: 0, boQuaCu: 0 };
  const now = p.now();
  const nowMs = now.getTime();
  // Kênh ngoài trangGui = chỉ ghi nhận (anh Dũng 08/12): phân loại + lưu ticket + báo nhóm, mọi giờ; KHÔNG bao giờ soạn/gửi khách.
  const chiGhi = !p.ch.trangGui.has(p.pageId);
  if (p.ch.cheDo === "tat") return { ...kq, viec: "tat" };
  // Ca NV (giờ làm): có choNvMs thì bot vẫn chạy, chỉ trả lời tin chờ quá choNvMs; không có thì nghỉ hẳn như cũ.
  const gioNv = !trongGioBot(now, p.ch);
  if (!chiGhi && gioNv && !p.ch.choNvMs) return { ...kq, viec: "ngoai_gio" };
  if (!chiGhi && p.ch.cheDo === "bat" && !p.gui) return { ...kq, viec: "loi", loi: "THIEU_CUA_GUI" };

  let giu = false;
  let loiDau: string | undefined;
  let docXong = false; // pha A chạy hết, không lỗi → mới được dời lanChayCuoi
  const ghiLoi = (e: unknown) => { loiDau ??= maLoi(e); };
  try {
    if (!(await p.kho.giuKhoa(p.pageId, now))) return { ...kq, viec: "bo_qua_khoa" };
    giu = true;
    const nghi = p.nghi ?? ((ms: number) => new Promise((ok) => setTimeout(ok, ms)));
    const dauKhoi = new Map<string, number>(); // conversationId → giờ tin khách đầu khối (trần chờ 300 giây)
    const truocDo = new Map<string, number | null>(); // conversationId → tin_khach_luc của dòng DB cũ (trước khi pha A ghi đè)

    // ---- Pha A: đọc + phân loại ----
    const trangThai = await p.kho.docTrangThai(p.pageId);
    const lan = trangThai?.lanChayCuoi ? Date.parse(trangThai.lanChayCuoi) : -Infinity;
    const tu = Math.max(lan - 5 * PHUT, nowMs - CU_MS);
    const ds = new Map<string, Awaited<ReturnType<typeof p.pancake.dsHoiThoai>>[number]>();
    let truocId: string | undefined;
    for (let i = 0; i < TOI_DA_TRANG; i += 1) {
      const trang = await p.pancake.dsHoiThoai({ since: Math.floor(tu / 1000), until: Math.floor(nowMs / 1000), ...(truocId ? { truocId } : {}) });
      const moi = trang.filter((h) => !ds.has(h.id));
      for (const h of moi) ds.set(h.id, h);
      if (!moi.length) break;
      truocId = trang.at(-1)!.id;
    }
    // Đợt thử chỉ một vài khách (PANCAKE_CHI_KHACH): hội thoại khác bỏ hẳn — không phân loại, không báo Discord, không gửi.
    const motKhach = [...ds.values()].filter((h) => h.type === "INBOX" && (h.customers?.length ?? 0) < 2
      && (!p.ch.chiKhach || p.ch.chiKhach.has(String(h.from?.id ?? ""))));
    const ungVien = motKhach.filter((h) => dangCho(h));
    const cu = await p.kho.docHoiThoai(p.pageId, motKhach.map((h) => h.id));
    // Khiếu nại mà NV / Botcake đã trả lời trước khi bot kịp xem (anh Dũng 09/12: trang GE 27 hội thoại / 3 ngày, bot chưa phân loại
    // tin nào) → vẫn phân loại tin khách mới, khieu_nai thì báo 🔴; không soạn, không gửi khách, không báo SĐT.
    // ponytail: hội thoại vừa cập nhật bị đọc tin lại mỗi lượt (~6 lần); DB chặn phân loại lặp. Lưu updated_at nếu Pancake kêu tải.
    const canhKhieuNai = async (h: (typeof motKhach)[number], tin: TinPancake[]) => {
      const dong = cu.get(h.id);
      const i = tin.findIndex((t) => laKhach(t.from, p.pageId));
      if (i < 0) return;
      const moc = Math.max(nowMs - NGAY, p.ch.batDauMs ?? -Infinity, dong ? Date.parse(dong.tinKhachLuc) : -Infinity);
      const kh = tinKhachDangCho(tin.slice(i), p.pageId, undefined, iso(moc));
      if (!kh) return;
      const { lichSu } = lichSuHoiThoai(tin.slice(i), p.pageId, undefined, Math.max(1, kh.text.split("\n").length));
      const pl = await p.phanLoai(kh.text, coSdt(kh.text), lichSu, h.from?.name ?? null);
      kq.phanLoai += 1;
      await p.kho.luuHoiThoai({
        pageId: p.pageId, conversationId: h.id, tenKhach: h.from?.name ?? null, tinKhach: kh.text, tinKhachLuc: iso(Date.parse(kh.luc)),
        coSdt: coSdt(kh.text), nhom: pl.nhom, gap: pl.gap, tomTat: pl.tomTat, maMay: pl.maMay, phanLoaiLuc: iso(nowMs),
        trangThai: dong?.trangThai === "cho" ? "cho" : "da_xu_ly", // dòng đang chờ: để pha B soạn câu MẪU như cũ
      });
      if (pl.nhom !== "khieu_nai") return;
      const lyDo = "đã có người/bot cũ trả lời — báo để theo dõi khiếu nại";
      await p.bao.chuyenNguoi({
        kenh: p.tenKenh, nhom: pl.nhom, lyDo, tomTat: pl.tomTat ?? "", khieuNai: true, tag: goiYTag({ maMay: pl.maMay, tinKhach: kh.text }),
        ...(p.ch.pingKhieuNai ? { ping: p.ch.pingKhieuNai } : {}),
      });
      kq.chuyen += 1;
      (kq.lyDoChuyen ??= []).push(lyDo);
      (kq.chiTiet ??= []).push({ cid: h.id, loai: "chuyen", khach: anPii(kh.text).slice(0, 500), lyDo });
    };
    const xong: string[] = [];
    // Tên quảng cáo theo ad_id, nhớ trong lượt (nhiều khách cùng một quảng cáo). Tra hỏng → soạn thiếu tên, lượt sau thử lại.
    // Đợt thử PANCAKE_QUEN_TRUOC: tin trước mốc coi như không có — bot gặp lại khách thử như khách mới.
    // du: đọc đủ 24 giờ khi SOẠN (anh Dũng 11/12: «quét hết hội thoại trong 1 ngày để xem đã gửi gì»); trang 1 = 30 tin mới nhất,
    // tối đa 4 trang. Pha A (quét khiếu nại mọi hội thoại mỗi phút) giữ 1 trang — đọc nhiều trang dễ dính 429.
    // ponytail: trần 4 trang (~120 tin) — nâng nếu gặp hội thoại dài hơn.
    const docTin = async (id: string, du = false): Promise<TinPancake[]> => {
      const tin = ganAnhBot(await p.pancake.tinNhan(id, du ? { trang: 4, tuMs: nowMs - NGAY } : {}));
      const moc = p.ch.quenTruocMs;
      return moc === undefined ? tin : tin.filter((t) => Date.parse(t.inserted_at) >= moc);
    };
    const tenQc = new Map<string, Pick<QuangCao, "ten" | "chienDich">>();
    async function quangCaoCua(tin: TinPancake[], moc: number): Promise<QuangCao | null> {
      const qc = quangCaoTrongTin(tin, moc);
      if (!qc?.adId || !p.pancake.dsQuangCao) return qc;
      if (!tenQc.has(qc.adId)) {
        const a = (await p.pancake.dsQuangCao([qc.adId]).catch(() => [])).find((x) => x.id === qc.adId);
        if (a) tenQc.set(qc.adId, { ...(a.name ? { ten: a.name } : {}), ...(a.campaign_name ? { chienDich: a.campaign_name } : {}) });
      }
      return { ...qc, ...tenQc.get(qc.adId) };
    }
    const doanTen = new Map<string, { gioi?: Gioi; tenGoi?: string | null }>(); // conversationId → đoán giới/tên gọi từ tên Facebook (chỉ trong lượt chạy này)
    for (const h of motKhach.filter((x) => !dangCho(x))) {
      try { await canhKhieuNai(h, await docTin(h.id)); } catch (e) { ghiLoi(e); }
    }
    for (const h of ungVien) {
      try {
        const tin = await docTin(h.id);
        const dong = cu.get(h.id);
        const kh = khoiCho(tin, p.pageId, dong?.discordBaoLuc, p.ch.batDauMs);
        if (!kh) { xong.push(h.id); await canhKhieuNai(h, tin); continue; } // Botcake / page tự trả lời rồi
        if (dong && Date.parse(kh.luc) <= Date.parse(dong.tinKhachLuc)) continue; // không có tin khách mới hơn lần đã phân loại
        // Mốc cũ chỉ là "lần khách nhắn trước" khi nó nằm trước khối này; còn không là mảnh của chính khối (lượt trước ghi) → dùng tin đã tải.
        if (dong && Date.parse(dong.tinKhachLuc) < Date.parse(kh.dau)) truocDo.set(h.id, Date.parse(dong.tinKhachLuc));
        dauKhoi.set(h.id, Date.parse(kh.dau));
        const text = kh.text || h.snippet || "";
        const co = h.has_phone || coSdt(text);
        const soTin = Math.max(1, kh.text.split("\n").length);
        const { lichSu } = lichSuHoiThoai(tin, p.pageId, undefined, soTin);
        const pl = await p.phanLoai(text, co, lichSu, h.from?.name ?? null);
        doanTen.set(h.id, { gioi: pl.gioi, tenGoi: pl.tenGoi });
        kq.phanLoai += 1;
        await p.kho.luuHoiThoai({
          pageId: p.pageId, conversationId: h.id, tenKhach: h.from?.name ?? null, tinKhach: text, tinKhachLuc: iso(Date.parse(kh.luc)),
          coSdt: co, nhom: pl.nhom, gap: pl.gap, tomTat: pl.tomTat, maMay: pl.maMay, phanLoaiLuc: iso(nowMs), trangThai: "cho",
        });
        // SĐT trong khối tin này → báo NV một lần mỗi khối (khối lớn dần thì lượt trước đã ghi mảnh có số → không báo lại).
        const daBaoSdt = dong && Date.parse(dong.tinKhachLuc) >= Date.parse(kh.dau) && coSdt(dong.tinKhach ?? "");
        if (coSdt(text) && !daBaoSdt) await p.bao.sdt({ kenh: p.tenKenh, nhom: pl.nhom ?? "chua_phan_loai", tomTat: pl.tomTat ?? "", tag: goiYTag({ maMay: pl.maMay, tinKhach: text }) }).catch(ghiLoi);
      } catch (e) { ghiLoi(e); }
    }
    if (xong.length) await p.kho.danhDauXuLy(p.pageId, xong);
    docXong = !loiDau;

    // ---- Pha B: soạn + gửi ----
    let luotGui = 0, loiGui = 0;
    const cho = await p.kho.dsCho(p.pageId); // đọc sau pha A, vòng B không đẻ dòng 'cho' mới → đủ để biết có dòng quá hạn không
    const hanCho = nowMs - 7 * NGAY;
    for (const d of cho) {
      if (luotGui >= TOI_DA_GUI || loiGui >= TOI_DA_LOI_GUI) break;
      if (p.ch.chiKhach && !p.ch.chiKhach.has(d.conversationId.split("_")[1] ?? "")) continue; // dòng chờ cũ của khách ngoài đợt thử
      const luc = Date.parse(d.tinKhachLuc);
      if (d.discordBaoLuc && Date.parse(d.discordBaoLuc) >= luc) continue; // đã báo cho đúng lượt tin khách này
      const yen = nowMs - luc;
      if (yen >= CU_MS) { // quá 30 phút: bỏ im lặng
        kq.boQuaCu += 1;
        await p.kho.danhDauXuLy(p.pageId, [d.conversationId]);
        continue;
      }
      const daiQua = nowMs - (dauKhoi.get(d.conversationId) ?? nowMs) >= YEN_TRAN_MS;
      const choNv = gioNv && !chiGhi;
      if (yen < (choNv ? p.ch.choNvMs! : p.ch.yenMs ?? YEN_MS) && (choNv || !daiQua)) continue;
      try {
        const r = await xuLyDong(d, luc);
        if (r === "gui") luotGui += 1;
        else if (r === "loi_gui") { luotGui += 1; loiGui += 1; }
      } catch (e) { ghiLoi(e); }
    }

    async function xuLyDong(d: DongHoiThoai, luc: number): Promise<"gui" | "loi_gui" | "khac"> {
      const id = d.conversationId;
      const ghiXong = async (danhDau = true) => {
        await p.kho.ghiBaoLuc(p.pageId, id, iso(Math.max(nowMs, luc)));
        if (danhDau) await p.kho.danhDauXuLy(p.pageId, [id]);
      };
      const tatCa = await docTin(id, true);
      // NV đã trả lời tin khách này (bot chưa) → vẫn soạn câu MẪU báo Discord, không gửi khách (anh Dũng 08/12); soạn trên hội thoại tới tin khách.
      const sau = (t: TinPancake) => Date.parse(t.inserted_at) > luc;
      const mau = !chiGhi && tatCa.some((t) => sau(t) && !laTinBot(t) && laNhanVien(t.from)) && !tatCa.some((t) => sau(t) && laTinBot(t));
      const tin = mau ? tatCa.filter((t) => !sau(t)) : tatCa;
      const kh = khoiCho(tin, p.pageId, d.discordBaoLuc, p.ch.batDauMs);
      if (!kh) { await p.kho.danhDauXuLy(p.pageId, [id]); return "khac"; } // NV/bot đã trả lời
      if (Date.parse(kh.luc) > luc) return "khac"; // khách nhắn thêm: pha A lượt sau phân loại lại
      const moi = (t: TinPancake) => Date.parse(t.inserted_at) > Date.parse(kh.luc) && (laTinBot(t) || laNhanVien(t.from));
      if (tin.some(moi)) { await ghiXong(); return "khac"; } // bot/NV đã nói sau tin khách: không soạn

      const ghiChiTiet = (loai: "gui" | "thu" | "mau" | "chuyen", them: { tin?: string[]; lyDo?: string; loi?: string; chuaGui?: string[] }) =>
        (kq.chiTiet ??= []).push({ cid: id, loai, khach: anPii(kh.text).slice(0, 500), ...them, ...(them.tin ? { tin: them.tin.map(anPii) } : {}) });
      let tag: string | null = null; // tag gợi ý (demo, chưa gắn thật) — gán sau khi biết quảng cáo
      const chuyen = async (lyDo: string) => {
        await p.bao.chuyenNguoi({
          kenh: p.tenKenh, nhom: d.nhom ?? "chua_phan_loai", lyDo, tomTat: d.tomTat ?? "", khieuNai: d.nhom === "khieu_nai", tag,
          ...(p.ch.pingKhieuNai ? { ping: p.ch.pingKhieuNai } : {}),
        });
        kq.chuyen += 1;
        (kq.lyDoChuyen ??= []).push(lyDo.slice(0, 160));
        ghiChiTiet("chuyen", { lyDo: lyDo.slice(0, 160) });
        await ghiXong();
        return "khac" as const;
      };
      if (chiGhi) return chuyen(CHI_GHI);

      const homNay = ngayVn(nowMs);
      const luotBot: number[] = [];
      for (const t of tin.filter(laTinBot).map((x) => Date.parse(x.inserted_at)).filter((ms) => ngayVn(ms) === homNay).sort((a, b) => a - b)) {
        if (luotBot.length === 0 || t - luotBot.at(-1)! > TOI_DA_LUOT_NGAY_CHO_MOT_HOI_THOAI) luotBot.push(t);
        else luotBot[luotBot.length - 1] = t;
      }
      const qc = await quangCaoCua(tin, Date.parse(kh.luc));
      // Hội thoại lọc tổng (khách đang hỏi, hoặc thẻ 4 bộ đã gửi): bot tối đa 2 lượt/ngày rồi chuyển NV — lọc tổng quan trọng (anh Dũng 11/12).
      const daGuiLocTong = daGuiThe(THE_LOC_TONG, tin.map((t) => t.message ?? ""));
      const locTong = daGuiLocTong || laTuVanLocTong({ nhom: d.nhom, tinKhach: kh.text, quangCao: qc });
      const chanTruoc0 = chanTruocSoan({
        nhom: d.nhom, gap: d.gap, coAnh: !mau && kh.anh.length > 0, // câu MẪU: bot xem ảnh khách (anh Dũng 09/12), không gửi
        // Ca NV: tới đây là tin đã chờ quá choNvMs không ai trả lời → bot được trả lời dù NV từng nhắn trong 24 giờ.
        nvTrong24h: !p.ch.boQuaNv24h && !mau && !gioNv && tin.some((t) => !laTinBot(t) && laNhanVien(t.from) && nowMs - Date.parse(t.inserted_at) < NGAY),
        botLuotHomNay: luotBot.length, daGuiHomNay: p.dem.doc(), tranNgay: p.ch.tranNgay, tinKhach: kh.text, ...(p.ch.tranLuot ? { tranLuot: p.ch.tranLuot } : {}),
      });
      const chanTruoc = chanTruoc0 ?? (locTong && luotBot.length >= 2 ? "qua_2_luot_loc_tong" : null);
      tag = goiYTag({ maMay: d.maMay, tinKhach: kh.text, quangCao: qc });
      // Tư vấn lọc tổng: thẻ 4 bộ + xin SĐT + báo NV, kể cả khi bộ phân loại ghi "gấp" — CHỈ lần đầu. Thẻ đã gửi → bot soạn theo câu
      // khách, không gửi lại (anh Dũng 11/12, tag «AI Trả lời sai»: bot gửi y hệt thẻ 3 lần trong 25 phút).
      // Thẻ cố định chỉ cho câu hỏi mẫu của quảng cáo; câu khách tự gõ → bot soạn theo nội dung hỏi (anh Dũng 11/12: khách hỏi
      // «có lọc nước uống hằng ngày ko» bị gửi thẻ 4 bộ). Quảng cáo / khách nhắc lọc tổng vẫn tính cho trần 2 lượt.
      const tvlt = laCauMauLocTong(kh.text) && !daGuiLocTong;
      if (chanTruoc && !(tvlt && chanTruoc === "gap")) { if (mau) { await ghiXong(); return "khac"; } return chuyen(chanTruoc); } // NV đã lo: không báo chuyển

      // Sổ chỉ dùng nếu lần khách nhắn trước (dòng DB cũ, hoặc tin khách liền trước trong hội thoại) ≤ 7 ngày.
      const truoc = truocDo.has(id) ? truocDo.get(id)! : tin.map((t) => Date.parse(t.inserted_at))
        .filter((ms, i) => laKhach(tin[i].from, p.pageId) && ms < Date.parse(kh.dau)).sort((a, b) => b - a)[0] ?? null;
      const so: SoCuoc | null = d.soCuoc && truoc !== null && truoc >= (p.ch.quenTruocMs ?? 0) ? d.soCuoc : null;
      const ls = lichSuHoiThoai(tin, p.pageId, undefined, Math.max(1, kh.text.split("\n").length), so ? undefined : TRAN_DUNG_SO);
      const kieu = kieuMo(tin, now, so);
      // Đoán giới/tên từ tên Facebook: ưu tiên sổ (so.doan), rồi kết quả pha A cùng lượt, cuối cùng gọi bộ phân loại (tối đa MỘT lần mỗi lần soạn, sau cổng chặn trước soạn).
      let doan: DoanTen | undefined = so?.doan;
      if (!doan && d.tenKhach) {
        let r = doanTen.get(id);
        if (!r) r = await p.phanLoai(d.tinKhach, d.coSdt, [], d.tenKhach).catch(() => undefined);
        if (r) doan = { gioi: r.gioi ?? "khong_ro", ten: r.tenGoi ?? null };
      }
      const soXh = so?.xung_ho?.goi === "anh/chị" ? undefined : so?.xung_ho; // "anh/chị" không phải xưng hô đã học
      const doanGoi: XungHo | null = soXh ? null : doan?.gioi === "nam" ? { goi: "anh", xung: "em" } : doan?.gioi === "nu" ? { goi: "chị", xung: "em" } : null;
      // Bot xem ảnh (anh Dũng 09/12, ca «giá còn 12tr5» — giá nằm trong ảnh sale NV gửi): ảnh NV/page gửi ≤ 24 giờ trước tin khách
      // (ảnh thẻ của bot đã có tên thẻ trong lịch sử → bỏ), tối đa TOI_DA_ANH mới nhất, rồi ảnh khách. Chỉ link CDN Pancake.
      const lucKh = Date.parse(kh.luc);
      const anh = [
        ...tin.filter((t) => !laTinBot(t) && !laKhach(t.from, p.pageId) && Date.parse(t.inserted_at) <= lucKh && lucKh - Date.parse(t.inserted_at) <= NGAY)
          .flatMap((t) => anhCua(t).reverse()).filter((u) => LINK_PANCAKE.test(u)).slice(0, TOI_DA_ANH).reverse()
          .map((url) => ({ nguoi: "GWT" as const, url })),
        ...kh.anh.filter((u) => LINK_PANCAKE.test(u)).map((url) => ({ nguoi: "Khách" as const, url })),
      ];
      // Lượt đầu (GWT chưa trả lời khách lần nào trước tin này): gửi thông tin trước, chưa xin SĐT (anh Dũng 11/12).
      const luotDau = !tin.some((t) => Date.parse(t.inserted_at) < lucKh && (laTinBot(t) || laNhanVien(t.from)));
      const coSo = ls.daCoSdt || d.coSdt;
      const xinSo = !coSo && !luotDau;
      // Câu chốt: lượt đầu không có (gửi thông tin trước); lượt sau xin SĐT một lần — GWT đã xin rồi thì thôi.
      const daXinSo = tin.some((t) => (laTinBot(t) || laNhanVien(t.from)) && /SĐT|số điện thoại/i.test(t.message ?? ""));
      const cuoi = luotDau || (xinSo && daXinSo) ? false : xinSo ? true : undefined;
      // Thẻ GWT (bot hay NV) đã gửi trong 24 giờ trước tin khách — báo model, và chặn gửi lặp sau khi soạn.
      const tin24h = tin.filter((t) => !laKhach(t.from, p.pageId) && lucKh - Date.parse(t.inserted_at) <= NGAY).map((t) => t.message ?? "");
      const theDaGui = THE_TRA_LOI.map((t) => t.ten).filter((ten) => daGuiThe(ten, tin24h));
      // Tư vấn lọc tổng: thẻ 4 bộ, rồi câu chốt (khách đã để số thì chỉ xin bản vẽ — NV gọi, bot không xin lại số).
      const k: KetQuaTra = tvlt
        ? { traLoi: xinSoLocTong(p.ch.hotline, !xinSo), the: THE_LOC_TONG, theTin: [1], canNv: false, khongTraLoi: false, lyDo: "", chanTuGui: [], xungHo: null, soCuoc: null }
        : await p.soan({ cauHoi: kh.text, khachDaNoi: [], lichSu: ls.lichSu, maMay: d.maMay, daCoSdt: ls.daCoSdt || d.coSdt, soCuoc: so, xungHoMacDinh: doanGoi, quangCao: qc, ...(anh.length ? { anh } : {}), ...(theDaGui.length ? { theDaGui } : {}) });
      // Thẻ đã gửi trong 24 giờ: không gửi lặp (anh Dũng 11/12). Còn chữ → gửi chữ; chỉ có thẻ → chuyển NV.
      const lapThe = !tvlt && Boolean(k.the && theDaGui.includes(k.the));
      if (lapThe && !k.traLoi.trim()) { if (mau) { await ghiXong(); return "khac"; } return chuyen(`thẻ ${k.the} đã gửi trong 24 giờ — không gửi lặp`); }
      const chanSau = chanSauSoan(k);
      if (chanSau) { if (mau) { await ghiXong(); return "khac"; } return chuyen(chanSau); }

      // Đọc lại ngay trước khi gửi: có tin NV/bot mới hơn tin khách → bỏ, không báo. (Câu mẫu không gửi → không cần.)
      if (!mau) {
        const lai = await docTin(id);
        const kiem = (t: TinPancake) => Date.parse(t.inserted_at) > Date.parse(kh.luc);
        if (lai.some((t) => kiem(t) && (laTinBot(t) || laNhanVien(t.from)))) { await ghiXong(); return "khac"; }
        if (lai.some((t) => kiem(t) && laKhach(t.from, p.pageId))) return "khac"; // khách nhắn thêm trong lúc soạn
      }

      const kXh = k.xungHo?.goi === "anh/chị" ? null : k.xungHo; // GPT "anh/chị" không mang thông tin: không học, không đè đoán
      const xh = kXh ?? soXh ?? doanGoi;
      const laDoan = Boolean(xh && doanGoi && xh.goi === doanGoi.goi && xh.xung === doanGoi.xung); // chỉ là đoán từ tên → không ghi vào sổ
      // Thẻ: [câu giới thiệu] + câu mở (chào / "Dạ …,") + câu dẫn ngắn → MỘT tin của thẻ (chữ + ảnh) → phần bot viết thêm → câu hỗ trợ.
      const the = k.the && k.theTin && !lapThe ? { ten: k.the, tin: k.theTin } : null;
      const tinGui = dungTinGui(the ? [CAU_DAN_THE, k.traLoi].filter((x) => x.trim()).join("\n\n") : k.traLoi,
        { kieu, xungHo: xh, ten: tenHopGioi(doan, xh?.goi ?? "anh/chị"), hotline: p.ch.hotline, hoiSo: !tvlt && xinSo, ...(cuoi === undefined ? {} : { cuoi }) });
      if (!tinGui.length) return chuyen("rong");
      const chu = (c: string): MucGui => ({ loai: "chu", chu: c });
      // [câu chào] · [nội dung chính: câu dẫn + thẻ (chữ, ảnh) + phần bot viết] · [câu chốt] — mỗi nhóm gom một tin (anh Dũng 11/12).
      const nhom = chiaNhom(tinGui, kieu);
      // Thẻ kèm như NV (CTS20KM → CTS20playlist), chỉ khi hội thoại chưa có.
      const kem = the ? theKem(the.ten, tin.map((t) => t.message ?? "")) : null;
      const theMuc = the ? [...dungMucGuiThe(the.ten, the.tin), ...(kem ? dungMucGuiThe(kem, [1]) : [])] : [];
      const chinh = the ? [...nhom.chinh.slice(0, 1).map(chu), ...theMuc, ...nhom.chinh.slice(1).map(chu)] : nhom.chinh.map(chu);
      const muc: MucGui[] = [...nhom.chao.map(chu), ...gopChu(chinh), ...gopChu(nhom.chot.map(chu))];
      if (!mau && muc.some((m) => m.loai === "anh") && p.ch.cheDo === "bat" && !p.guiAnh) return chuyen("thieu_cua_gui_anh");
      const moTa = (ds: readonly MucGui[]) => ds.map((m) => (m.loai === "chu" ? m.chu : `🖼 ${m.nhan}`));

      const baoDaGui = async (tinDa: string[], thu: boolean) => {
        await p.bao.daGui({ kenh: p.tenKenh, nhom: d.nhom ?? "", tomTat: d.tomTat ?? "", tin: tinDa, thu, ...(mau ? { mau } : {}), khach: kh.text, tag });
        if (tvlt && !mau) await p.bao.chuyenNguoi({ kenh: p.tenKenh, nhom: d.nhom ?? "tu_van", lyDo: coSo ? "tư vấn lọc tổng — khách đã để số, bot đã gửi thẻ 4 bộ + xin bản vẽ, NV gọi" : xinSo ? "tư vấn lọc tổng — bot đã gửi thẻ 4 bộ + xin bản vẽ, SĐT, NV theo dõi" : "tư vấn lọc tổng — bot đã gửi thẻ 4 bộ + hỏi ngân sách, bản vẽ (lượt đầu chưa xin SĐT), NV theo dõi", tomTat: d.tomTat ?? "", khieuNai: false, tag });
      };
      if (p.ch.cheDo === "thu" || mau) {
        if (!mau) kq.thu += 1;
        ghiChiTiet(mau ? "mau" : "thu", { tin: moTa(muc) });
        await baoDaGui(moTa(muc), true).catch(ghiLoi);
        await ghiXong();
        return "gui";
      }
      // Hai pha (gui-the.ts): tải + đẩy đủ ảnh trước, rồi gửi theo thứ tự; hỏng giữa chừng thì dừng, không thử lại.
      const khongAnh = async () => { throw new Error("THIEU_CUA_GUI_ANH"); };
      const r = await guiThe(muc, {
        gui: p.gui!, nghi,
        taiAnh: p.guiAnh?.taiAnh ?? (async () => null), taiLenAnh: p.guiAnh?.taiLenAnh ?? khongAnh, guiAnh: p.guiAnh?.guiAnh ?? khongAnh,
        // NV vào giữa chuỗi tin (đo 2026-12-08 18:55: NV trả lời 1 giây sau tin bot đầu, hai bên gửi xen kẽ) → bot dừng.
        dung: async () => (await docTin(id)).some((t) => Date.parse(t.inserted_at) > Date.parse(kh.luc) && !laTinBot(t) && laNhanVien(t.from)),
      }, id);
      const daGui = moTa(r.daGui);
      const hong = r.loi ? maSach(r.loi) : null;
      if (hong) {
        if (hong !== NV_VAO_GIUA) await p.bao.loi({ kenh: p.tenKenh, ma: hong }).catch(ghiLoi); // NV vào: bot nhường, không phải lỗi
        if (!daGui.length) { await ghiXong(false); return "loi_gui"; }
      }
      // Đã có tin tới khách: mọi việc sau phải chạy dù Discord hỏng, để không gửi lặp lượt sau.
      kq.gui += 1;
      // Gửi đứt giữa chừng: ghi cả phần chưa tới khách để biết khách thiếu gì (2026-12-08: đứt sau 2/4 bộ lọc tổng, trông như bot chọn WH15A).
      ghiChiTiet("gui", { tin: daGui, ...(hong ? { loi: hong, chuaGui: moTa(muc.slice(r.daGui.length)).map(anPii) } : {}) });
      p.dem.tang();
      await baoDaGui(daGui, false).catch(ghiLoi);
      await ghiXong(); // đóng dòng TRƯỚC sổ: sổ hỏng không được để dòng mở lại → soạn/báo lại
      const { xung_ho: _boXh, doan: _boDoan, ...soMoi } = k.soCuoc ?? { nhu_cau: "", da_xong: [], con_mo: [] };
      const sach = chuanSoCuoc({ ...soMoi, ...(xh && !laDoan ? { xung_ho: xh } : {}), ...(doan ? { doan } : {}) });
      if (sach) await p.kho.ghiSoCuoc(p.pageId, id, sach).catch(ghiLoi);
      return hong && hong !== NV_VAO_GIUA ? "loi_gui" : "gui";
    }

    // Chỉ PATCH khi dsCho có dòng quá 7 ngày (18/12: trước gọi mỗi lượt, ~5.000 PATCH rỗng/ngày).
    if (cho.some((d) => Date.parse(d.tinKhachLuc) < hanCho)) await p.kho.hetHanCho(p.pageId, new Date(hanCho));
  } catch (e) {
    ghiLoi(e);
  } finally {
    if (giu) {
      try { await p.kho.nhaKhoa(p.pageId, docXong ? { lanChayCuoi: now.toISOString() } : {}); } catch (e) { ghiLoi(e); }
    }
  }
  return loiDau ? { ...kq, viec: "loi", loi: loiDau } : kq;
}
