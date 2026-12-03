// chuyển từ GWT-ERP lib/chatbot/kenh/pancake/the-tra-loi.ts @4996009, danh sách thẻ làm lại 2026-11-30.
/**
 * Thẻ trả lời nhanh Pancake (chữ + ảnh) BOT ĐƯỢC GỬI — anh Dũng chốt 2026-11-30 ("làm phần cho bot gửi thẻ kèm ảnh").
 * Chọn được thẻ thì khách nhận Y HỆT MỘT tin của thẻ (chữ + đúng ảnh của tin đó), như nhân viên bấm thẻ rồi chọn một tin
 * (đã chốt 2026-10-27). `tin` = các tin bot được chọn (vắng = mọi tin); tin ngoài danh sách là của nhân viên (quà cũ, so sánh
 * hãng khác…). `khi` viết cho model đọc, rút từ audit 90 ngày (5.658 hội thoại, 2026-11-30: khách hỏi gì thì NV gửi thẻ nào)
 * + đọc ảnh từng thẻ.
 * Bỏ ra (cố ý): xinsdt (bot tự xin số), showroom, muahangshopee / shopee, LivestreamHannahOlala, wavelife, koduocdung-whpromo,
 * datcoc, thanhtoan, followup, hotline, comment, bảo trì có giá (goibaotri, baotri, baotriloctong), hướng dẫn sau bán (*hdsd),
 * ssPOU / sosanhwh2 / sosanheco (giá làm tròn "20 triệu", "250 triệu" — lệch giá thật, kiểm giá chặn hết). sosanhwh2 vào lại 2026-12-03 bằng chuBot.
 * Nội dung thẻ ở `the-noi-dung.ts` — tệp SINH bằng scripts/the-tra-loi-tu-xlsx.ts từ tệp xuất "Hỗ trợ trả lời" của Pancake.
 */
import { NOI_DUNG_THE } from "./the-noi-dung.ts";

/** `chuBot` (thẻ một tin): chữ bot gửi THAY chữ thẻ, giữ nguyên ảnh — khi chữ thẻ có số làm tròn mà kiểm giá chặn. */
export interface TheTraLoi { ten: string; khi: string; tin?: readonly number[]; chuBot?: string }
/** Một tin của thẻ (một dòng tệp xuất), đánh số từ 1. `chiNv` = lý do bot không được gửi tin này. */
export interface TinCuaThe { so: number; chu: string; anh: readonly string[]; chiNv: string | null }

export const THE_TRA_LOI: readonly TheTraLoi[] = [
  // Giá / khuyến mãi một máy (chữ + ảnh banner). Tin nào chỉ có giá thì bot thêm đoạn quà ở tra_loi.
  { ten: "CTS20KM", tin: [3], khi: "khách hỏi giá / khuyến mãi CTS20 (kể cả câu soạn sẵn \"Máy lọc nước GE có giá bao nhiêu?\" từ quảng cáo CTS20). Tin 3 chỉ có giá → tra_loi = đoạn quà tháng này" },
  { ten: "CTD50KM", tin: [2], khi: "khách hỏi giá / khuyến mãi CTD50 (kể cả câu soạn sẵn từ quảng cáo CTD50). Tin 2 chỉ có giá → tra_loi = đoạn quà tháng này" },
  { ten: "CTS10KM", khi: "khách hỏi giá / khuyến mãi CTS10" },
  { ten: "USH10KM", khi: "khách hỏi giá / khuyến mãi USH10 (tin 1 vòi đen, tin 2 vòi inox — chọn theo màu khách hỏi, chưa rõ thì tin 1)" },
  { ten: "GN610KM", khi: "khách hỏi giá / khuyến mãi GN610, \"mẫu giảm 30% là mẫu nào\"" },
  // Giới thiệu máy (chữ + nhiều ảnh).
  { ten: "CTS20", khi: "khách hỏi CTS20 có tính năng gì, xin thông tin / chi tiết CTS20" },
  { ten: "CTD50", khi: "khách hỏi CTD50 có tính năng gì, xin thông tin / chi tiết CTD50" },
  { ten: "CTS10info", khi: "CTS10: tin 1 = tính năng, thông tin máy; tin 2 = lõi CFNC + bình ga CO2 (thời gian thay, giá); tin 3 = ảnh lắp thực tế" },
  { ten: "GN610product", khi: "khách hỏi GN610 là máy gì, có chức năng gì, xin thông tin GN610 (máy âm tủ bếp)" },
  { ten: "gn620product", khi: "khách hỏi GN620 là máy gì, có chức năng gì, xin thông tin GN620" },
  { ten: "USH10", khi: "khách hỏi USH10 có tính năng gì, xin thông tin USH10 (tin 1 vòi đen, tin 2 vòi inox)" },
  { ten: "productinfo", khi: "DN810: tin 1 = giới thiệu máy 2 vòi (uống + nấu ăn); tin 2 = 3 lõi, chu kỳ và giá thay; tin 3 = 2 đường nước ra" },
  { ten: "sosanhcts20-10", khi: "khách phân vân / hỏi khác nhau giữa CTS20 và CTS10" },
  // Lõi lọc.
  { ten: "CTS20lõi", khi: "khách hỏi lõi của CTS20: gồm lõi nào, bao lâu thay, chi phí thay" },
  { ten: "CTD50lõi", khi: "khách hỏi lõi của CTD50: gồm lõi nào, bao lâu thay, chi phí thay" },
  { ten: "GN610lõi", khi: "khách hỏi lõi của GN610: gồm lõi nào, bao lâu thay, chi phí thay" },
  // Lắp đặt / kích thước.
  { ten: "CTS20lapdat", khi: "khách hỏi kích thước CTS20, xin ảnh CTS20 lắp thực tế" },
  // Lọc tổng (chỉ WH30A / WH15A; tin ECO chỉ khi khách hỏi phương án rẻ hơn — luật lọc tổng ở lời dặn).
  // anh Dũng chốt 2026-12-03: khách xin tư vấn lọc tổng thì gửi thẻ này rồi mới xin SĐT (NV dùng nhiều nhất với quảng cáo lọc tổng:
  // 673 lượt / 90 ngày). Chữ thẻ làm tròn giá ("250 triệu") → bot gửi chuBot không số; giá niêm yết đúng số nằm trong 4 ảnh.
  { ten: "sosanhwh2", khi: "khách hỏi lọc tổng chung chung (tư vấn lọc tổng, lọc nước gia đình / cả nhà, có những bộ nào, giá các bộ) mà chưa nêu bộ cụ thể",
    chuBot: "Đây là 4 giải pháp lọc tổng GE bên em ạ. Nhà biệt thự hoặc nhiều người thì phù hợp nhất dòng WH30A hoặc WH30A ECO; căn hộ chung cư hoặc ít người thì phù hợp nhất dòng WH15A hoặc WH15A ECO ạ." },
  { ten: "whproductinfo", khi: "lọc tổng, thông tin + giá trọn gói MỘT bộ: tin 1 WH30A, tin 3 WH15A; tin 2 WH30A ECO, tin 4 WH15A ECO (ECO chỉ khi khách hỏi rẻ hơn)" },
  { ten: "hinhlapdat", khi: "lọc tổng, khách xin hình ảnh / kích thước lắp đặt: tin 1 WH30A, tin 2 WH15A, tin 3 WH15A ECO, tin 4 WH30A ECO (ECO chỉ khi khách hỏi rẻ hơn), tin 5 lắp ngoài trời không tủ che" },
  { ten: "3thietbi", khi: "lọc tổng, khách hỏi hệ thống gồm những thiết bị nào, mỗi thiết bị làm gì: tin 1 bộ tiêu chuẩn, tin 2 bộ ECO" },
  { ten: "sodolapdat", khi: "lọc tổng, khách hỏi nên đặt / lắp ở vị trí nào, sơ đồ lắp cho nhà mặt đất" },
  { ten: "chatluongnuoc", khi: "lọc tổng, khách hỏi nước sau lọc đạt chỉ tiêu gì, độ cứng, cam kết chất lượng nước" },
  { ten: "nuocgieng", tin: [1], khi: "khách hỏi lọc tổng dùng cho nước giếng khoan / nước mưa được không" },
  // Chung.
  { ten: "baohanh", khi: "khách hỏi chính sách bảo hành: tin 1 máy lọc uống (để bàn / âm tủ), tin 2 lọc tổng" },
  { ten: "GMineral", khi: "khách hỏi máy dùng công nghệ lọc gì, có giữ khoáng không, khác RO thế nào" },
  { ten: "brand", tin: [1], khi: "khách hỏi GE là hãng gì, thương hiệu nào, có uy tín không" },
  { ten: "sanxuat", khi: "khách hỏi máy của hãng nào, sản xuất ở đâu, xuất xứ, hàng chính hãng không" },
  { ten: "quatangPOU", khi: "khách hỏi không lấy quà thì có được trừ tiền / giảm thêm không" },
];

const LY_DO_STK = "có số tài khoản ngân hàng";
/** Tin có số tài khoản ngân hàng (số tài khoản / STK / số TK, cả chữ kiểu 𝐒𝐓𝐊 — NFKC): bot không bao giờ gửi. */
export const coSoTaiKhoan = (chu: string): boolean =>
  /số\s*tài\s*khoản|(?<!\p{L})(?:stk|số\s*tk)(?!\p{L})/u.test(chu.normalize("NFKC").toLowerCase());

const theCua = (ten: string) => THE_TRA_LOI.find((t) => t.ten === ten);

/** Các tin của thẻ theo thứ tự; `tin` = số tin đã chọn (vắng = mọi tin). Tin ngoài `THE_TRA_LOI.tin` → chiNv. Thẻ không có nội dung → []. */
export function tinCuaThe(ten: string, tin?: readonly number[]): TinCuaThe[] {
  const { tin: duoc, chuBot } = theCua(ten) ?? {};
  return (NOI_DUNG_THE[ten] ?? []).map((x, i) => ({
    so: i + 1, chu: (i === 0 && chuBot) || x.chu, anh: x.anh,
    chiNv: x.chiNv ?? (coSoTaiKhoan(x.chu) ? LY_DO_STK : null) ?? (duoc && !duoc.includes(i + 1) ? "tin dành cho nhân viên" : null),
  })).filter((t) => !tin || tin.includes(t.so));
}

/**
 * Tin model chọn → [số tin]. Đã chốt 2026-10-27: nhân viên gõ thẻ thì chọn MỘT tin phù hợp, không gửi cả mấy tin — bot cũng vậy.
 * Thẻ một tin luôn [1]; nhiều tin thì nhận đúng một số hợp lệ (số, hoặc mảng chỉ một số khác nhau); không chọn được → null.
 */
export function chonTin(ten: string, raw: unknown): number[] | null {
  const n = NOI_DUNG_THE[ten]?.length ?? 0;
  if (n === 1) return [1];
  const so = new Set((Array.isArray(raw) ? raw : [raw]).filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= n));
  return so.size === 1 ? [...so] : null;
}

/** Danh sách thẻ cho lời dặn: tên + lúc dùng + từng tin bot được chọn (đầu chữ, số ảnh). */
export function khoiThe(): string {
  return THE_TRA_LOI.filter((t) => NOI_DUNG_THE[t.ten]?.length).flatMap((t) => {
    const ds = tinCuaThe(t.ten).filter((x) => !x.chiNv);
    return [`- ${t.ten}: ${t.khi}`, ...ds.map((x) => `  tin ${x.so}: «${[...x.chu.replace(/\s+/g, " ").trim()].slice(0, 90).join("")}» (${x.anh.length} ảnh)`)];
  }).join("\n");
}
