// chép từ GWT-ERP lib/chatbot/kenh/pancake/tu-gui.ts @c2f3719 (tachDoan, inDamUnicode, tenGoi, coHotline, CAU_HO_TRO);
// kieuMo / dungTinGui là phần mới của gwt-app (spec §6.6): chào / giới thiệu / "Dạ <gọi> <tên>," theo trạng thái hội thoại.
import type { TinPancake } from "./doc.ts";
import { CAU_GIOI_THIEU, coCauBao, DAU_BOT, laNhanVien, laTinBot } from "./loc.ts";
import type { SoCuoc, XungHo } from "./so-cuoc.ts";

export type KieuMo = "gioi_thieu" | "chao" | "da";
const SAU_GIO = 6 * 3600_000;

/** Chưa có câu giới thiệu trong hội thoại, hoặc sổ cuộc đã hết hạn (null) → giới thiệu lại; tin GWT/bot gần nhất cũ > 6 giờ → chào; còn lại "Dạ". */
export function kieuMo(tin: TinPancake[], now: Date, soCuoc: SoCuoc | null): KieuMo {
  if (!soCuoc || !tin.some((t) => coCauBao(`${t.original_message ?? ""}${t.message ?? ""}`))) return "gioi_thieu";
  const moi = Math.max(...tin.filter((t) => laTinBot(t) || laNhanVien(t.from)).map((t) => Date.parse(t.inserted_at)));
  return now.getTime() - moi > SAU_GIO ? "chao" : "da";
}

/** Câu trả lời đã có hotline (khách xin hotline) → không thêm câu hỗ trợ nhắc lại hotline. */
const coHotline = (traLoi: string, hotline: string) => {
  const so = hotline.replace(/\D/g, "");
  return Boolean(so) && traLoi.replace(/(\d)[ .](?=\d)/g, "$1").includes(so);
};

/** Tên Facebook để chào: bỏ emoji / ký hiệu, chữ kiểu (𝐀) về chữ thường (NFKC). Có số, link, @, không còn chữ cái, hay dài quá 30 ký tự → null. */
export function tenGoi(ten: string | null | undefined): string | null {
  const s = (ten ?? "").normalize("NFKC");
  if (/\d|https?:|www\.|@/i.test(s)) return null;
  const sach = s.replace(/[^\p{L}\p{M}' .-]/gu, " ").replace(/\s+/g, " ").trim();
  return /\p{L}/u.test(sach) && [...sach].length <= 30 ? sach : null;
}

// Khách chưa để số: chỉ xin SĐT để NV gọi lại, không kèm hotline (anh Dũng 09/12; thêm "có thể" 11/12). Đã có số: nhắc hotline như cũ.
export const CAU_HO_TRO = (hotline: string, hoiSo: boolean, goi = "anh/chị") => (hoiSo
  ? `${goi[0].toUpperCase()}${goi.slice(1)} có thể để lại SĐT để chuyên gia bên em gọi lại tư vấn thêm và báo giá sớm nhất ạ.`
  : `Nếu cần hỗ trợ nhanh hơn ${goi} có thể gọi hotline ${hotline} ạ.`);

/** Mỗi đoạn (cách nhau dòng trống) một tin như NV nhắn; dòng liền nhau (gạch đầu dòng "•") ở chung một tin. */
export function tachDoan(traLoi: string): string[] {
  return traLoi.trim().split(/\n\s*\n/).map((s) => s.trim())
    // Câu dẫn / tiêu đề kết ":" (kể cả "**Tiêu đề:**") đi liền phần dưới của nó.
    .reduce<string[]>((ds, s) => (ds.at(-1)?.replace(/\*+$/, "").endsWith(":") ? [...ds.slice(0, -1), `${ds.at(-1)}\n${s}`] : [...ds, s]), []);
}

const DAM_SO = 0x1d7ce, DAM_HOA = 0x1d400, DAM_THUONG = 0x1d41a;
/** Messenger không đọc markdown: "**…**" đổi sang chữ đậm Unicode. Chữ có dấu tách NFD rồi giữ dấu ghép; Đ/đ giữ nguyên. "**" lẻ bị bỏ. */
export function inDamUnicode(s: string): string {
  const dam = (t: string) => [...t.normalize("NFD")].map((c) => {
    const m = c.charCodeAt(0);
    if (c >= "0" && c <= "9") return String.fromCodePoint(DAM_SO + m - 48);
    if (c >= "A" && c <= "Z") return String.fromCodePoint(DAM_HOA + m - 65);
    if (c >= "a" && c <= "z") return String.fromCodePoint(DAM_THUONG + m - 97);
    return c;
  }).join("").normalize("NFC");
  return s.replace(/\*\*(.+?)\*\*/g, (_, t: string) => dam(t)).replaceAll("**", "");
}

const MOI_SDT_CUOI = /\s*(?:Anh\/chị|Anh|Chị)\s+cần tư vấn thêm về sản phẩm có thể để lại SĐT để được chuyên gia liên hệ hỗ trợ ạ\.?\s*$/;
const CHAO_GPT = /^(dạ\s*,?\s*)?(chào|xin chào)[^.!?\n]*[.!?]\s*/i;
const DA_DAU = /^dạ\s*,?\s*/i;

/** Mỗi tin kết "ạ" (trước dấu . ? ! cuối; không dấu thì thêm " ạ."). Luôn "ạ" ở cuối (spec §6.6), trừ khi dòng cuối là gạch đầu dòng "• ". "ạ" phải là từ riêng ("lạ", "mặt nạ" chưa tính). */
function ketA(s: string): string {
  if (/(^|\n)• [^\n]*$/.test(s.trimEnd())) return s; // dòng cuối là gạch đầu dòng: giữ nguyên, không " ạ"
  const m = /^([\s\S]*?)([.?!…]*)$/.exec(s.trimEnd())!;
  if (/(^|\s)ạ$/u.test(m[1])) return s;
  return m[2] ? `${m[1]} ạ${m[2]}` : `${s.trimEnd()} ạ.`;
}

export function dungTinGui(
  traLoi: string,
  // cuoi: có thêm câu chốt (xin SĐT / hotline) không; bỏ trống = chỉ lượt giới thiệu (luot.ts quyết theo lượt, anh Dũng 11/12).
  o: { kieu: KieuMo; xungHo: XungHo | null; ten: string | null; hotline: string; hoiSo: boolean; cuoi?: boolean },
): string[] {
  const goi = o.xungHo?.goi ?? "anh/chị";
  const ten = o.ten; // tên gọi (ten_goi đã kiểm ở phan-loai.ts); null → chào không kèm tên
  const CO_CHU = /\p{L}/u;
  const chuan = (x: string) => { // đoạn đầu: bỏ câu chào GPT lỡ viết (bot tự chào theo `kieu`)
    let d = x.replace(CHAO_GPT, "");
    if (o.kieu === "da") { // bỏ "Dạ" của GPT để khỏi "Dạ anh Hùng, dạ …"; chữ đầu hạ thường vì nối sau dấu phẩy
      d = d.replace(DA_DAU, "");
      if (/^\p{Lu}\p{Ll}/u.test(d)) d = d[0].toLowerCase() + d.slice(1); // "Máy" → "máy"; "CTS20" giữ
    }
    return d;
  };
  // Đoạn không có chữ ("Dạ.", chỉ lời chào, dấu câu lẻ) bỏ TRƯỚC; câu mở luôn đi vào đoạn đầu còn lại.
  const themHoTro = (o.cuoi ?? o.kieu === "gioi_thieu") && !coHotline(traLoi, o.hotline);
  // Sẽ thêm CAU_HO_TRO (đã có lời mời SĐT) → bỏ lời mời SĐT GPT lỡ viết cuối, chỉ còn một lời mời.
  const ps = tachDoan(themHoTro ? traLoi.replace(MOI_SDT_CUOI, "") : traLoi);
  let dau = "";
  while (ps.length && !CO_CHU.test((dau = chuan(ps[0])))) ps.shift();
  if (!ps.length) return []; // không còn nội dung → bên gọi coi [] là không gửi
  const sau = ps.slice(1).filter((x) => CO_CHU.test(x));
  const them = ten ? ` ${ten}` : "";
  const mo = o.kieu === "da" ? `Dạ ${goi}${them}, `
    : `Chào ${goi}${them}! ${o.kieu === "gioi_thieu" ? `${o.xungHo?.xung === "chau" ? "Cháu" : "Em"}${CAU_GIOI_THIEU.slice(2)} ạ. ` : ""}`;
  // Câu chào (kèm giới thiệu) là một đoạn riêng — anh Dũng 2026-12-11: "câu chào vẫn phải tách riêng"; "Dạ …," đi liền nội dung.
  const tin = o.kieu === "da" ? [mo + ketA(dau), ...sau.map(ketA)] : [mo.trim(), ketA(dau), ...sau.map(ketA)];
  if (themHoTro) tin.push(CAU_HO_TRO(o.hotline, o.hoiSo, goi));
  if (goi !== "anh/chị") { // xưng hô đã rõ: "anh/chị" GPT lỡ viết sót đổi theo
    const hoa = goi[0].toUpperCase() + goi.slice(1);
    tin.forEach((t, i) => { tin[i] = t.replaceAll("Anh/chị", hoa).replaceAll("anh/chị", goi); });
  }
  // Không dòng trống trong một cụm (anh Dũng 2026-12-07): câu dẫn / tiêu đề đi liền dòng "• " đầu.
  // Mỗi phần tử là một ĐOẠN; luot.ts gom các đoạn chữ liền nhau thành một tin (gopChu, chị Trang 2026-12-11: không nhiều bubble).
  return tin.map((s) => `${inDamUnicode(s).replace(/\n\s*\n/g, "\n")}${DAU_BOT}`);
}

// anh Dũng 2026-12-11 (sau góp ý chị Trang "không nhiều bubble"): một lượt = [câu chào] · [nội dung chính, MỘT tin] · [câu chốt, MỘT tin].
// Câu chốt = các đoạn CUỐI là câu hỏi lại khách hoặc lời mời (SĐT, bản vẽ, hotline, liên hệ); nội dung chính luôn giữ ít nhất một đoạn.
const CHOT = /\?\s*$|SĐT|số điện thoại|bản vẽ|hotline|liên hệ/iu;
const laCauChot = (doan: string) => !doan.includes("\n• ") && CHOT.test(doan.replace(DAU_BOT, "").trim());
export function chiaNhom(tin: readonly string[], kieu: KieuMo): { chao: string[]; chinh: string[]; chot: string[] } {
  const nChao = kieu === "da" ? 0 : Math.min(1, tin.length);
  let cuoi = tin.length;
  while (cuoi - 1 > nChao && laCauChot(tin[cuoi - 1])) cuoi -= 1;
  return { chao: tin.slice(0, nChao), chinh: tin.slice(nChao, cuoi), chot: tin.slice(cuoi) };
}
