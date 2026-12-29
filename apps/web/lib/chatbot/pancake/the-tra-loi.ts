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
  // anh Dũng 2026-12-07: «chỉ ưu tiên dùng các thẻ nhân viên dùng nhiều». Giữ thẻ NV gửi ≥ 20 lượt / 90 ngày — CHỈ đếm lượt nhân viên (ai = "nv"), KHÔNG học Pancake tự động (audit 2026-11-30,
  // ~/tmp-pancake-app/audit/bao-cao.md trên Mac mini). Bỏ (lượt): GMineral 13, GN610KM 10, nuocgieng 10, brand 10, chatluongnuoc 8,
  // 3thietbi 4, productinfo 3, sosanhcts20-10 2, sodolapdat 2, gn620product 1, USH10 1, USH10KM 1, GN610lõi 0 — các ca đó bot tự viết.
  // anh Dũng 2026-12-07 («set lại rule cho từng thẻ»): mỗi máy uống có 2 loại thẻ — THẺ KHUYẾN MÃI (…KM, tin có GIÁ BÁN CUỐI) cho
  // giá / khuyến mãi / quà; THẺ GIỚI THIỆU (tính năng + ảnh) cho tính năng / thông tin / tư vấn. Chọn loại theo ĐIỀU KHÁCH ĐANG HỎI
  // (hoặc điều GWT vừa hỏi «máy nào để gửi …» mà khách đáp bằng tên máy) — lỗi đã gặp: hỏi quà → chọn máy → bot gửi thẻ CTS20 không giá.
  // Thẻ khuyến mãi (chữ + ảnh banner). Tin nào chỉ có giá thì bot thêm đoạn quà ở tra_loi. Chỉ CTS20, CTD50, CTS10 có thẻ KM.
  // CTS20 thôi tặng GN610 (chị Trang 2026-12-29, giữ máy lại bán): chỉ còn tin 1 trên Pancake (giá + quà 14.900.000đ). `tin: [1]` để lần xuất
  // tệp sau có kéo tin GN610 cũ về thì bot vẫn không gửi. Số trên thẻ phải khớp quà CTS20NG ở chatbot.promotions, lệch là bot tự chặn.
  { ten: "CTS20KM", tin: [1], khi: "GỬI khi khách hỏi giá / khuyến mãi / quà của CTS20 (kể cả câu soạn sẵn \"Máy lọc nước GE có giá bao nhiêu?\" từ quảng cáo CTS20), hoặc chọn CTS20 sau khi GWT hỏi máy nào để gửi giá / quà. KHÔNG khi khách hỏi tính năng (→ CTS20). Tin đã có đủ giá và quà → tra_loi không kể lại quà" },
  { ten: "CTD50KM", tin: [2], khi: "GỬI khi khách hỏi giá / khuyến mãi / quà của CTD50 (kể cả câu soạn sẵn từ quảng cáo CTD50), hoặc chọn CTD50 sau khi GWT hỏi máy nào để gửi giá / quà. KHÔNG khi khách hỏi tính năng (→ CTD50). Tin 2 chỉ có giá → tra_loi = đoạn quà tháng này" },
  { ten: "CTS10KM", khi: "GỬI khi khách hỏi giá / khuyến mãi / quà của CTS10, hoặc chọn CTS10 sau khi GWT hỏi máy nào để gửi giá / quà. KHÔNG khi khách hỏi tính năng (→ CTS10info tin 1). Tin đã có quà → tra_loi không kể lại quà" },
  // Thẻ giới thiệu (chữ + nhiều ảnh, KHÔNG có giá bán cuối) — không bao giờ dùng để trả lời câu hỏi giá / khuyến mãi / quà.
  { ten: "CTS20", khi: "GỬI khi khách hỏi CTS20 có tính năng gì, xin thông tin / chi tiết CTS20, hoặc chọn CTS20 sau bảng giá nhiều máy / sau khi GWT hỏi phân khúc để tư vấn. KHÔNG khi khách đang hỏi giá / khuyến mãi / quà (→ CTS20KM)" },
  { ten: "CTD50", khi: "GỬI khi khách hỏi CTD50 có tính năng gì, xin thông tin / chi tiết CTD50, hoặc chọn CTD50 sau bảng giá nhiều máy / sau khi GWT hỏi phân khúc để tư vấn. KHÔNG khi khách đang hỏi giá / khuyến mãi / quà (→ CTD50KM)" },
  // tin 2 (lõi + bình ga) có giá nạp ga 600.000đ không có trong Masterdata → kiểm giá chặn → bỏ khỏi bot (đo 2026-12-07); lõi CTS10 bot tự trả lời theo tra_may.
  { ten: "CTS10info", tin: [1, 3], khi: "CTS10 — tin 1 (tính năng, thông tin máy): GỬI khi khách hỏi CTS10 có tính năng gì, xin thông tin CTS10, hoặc chọn CTS10 sau bảng giá nhiều máy / sau khi GWT hỏi phân khúc để tư vấn; tin 3: khách xin ảnh CTS10 lắp thực tế. KHÔNG khi khách đang hỏi giá / khuyến mãi / quà (→ CTS10KM)" },
  { ten: "GN610product", khi: "GỬI khi khách hỏi GN610 là máy gì, có chức năng gì, xin thông tin GN610 (máy âm tủ bếp), hoặc chọn GN610 sau bảng giá nhiều máy / sau khi GWT hỏi phân khúc để tư vấn. GN610 không có thẻ giá: khách hỏi giá thì báo giá trong tra_loi theo tra_may" },
  // Lõi lọc.
  { ten: "CTS20lõi", khi: "GỬI khi khách hỏi lõi của CTS20: gồm lõi nào, bao lâu thay, chi phí thay" },
  { ten: "CTD50lõi", khi: "GỬI khi khách hỏi lõi của CTD50: gồm lõi nào, bao lâu thay, chi phí thay" },
  // Lắp đặt / kích thước.
  { ten: "CTS20lapdat", khi: "GỬI khi khách hỏi kích thước CTS20, xin ảnh CTS20 lắp thực tế. KHÔNG cho máy khác" },
  // NV gửi 207 lượt / 90 ngày (2026-12-07, chỉ lượt NV): 127 lượt ngay sau thẻ giá CTS20KM / CTD50KM (giữa vị ~6 giây), còn lại khi khách xin video.
  { ten: "CTS20playlist", khi: "GỬI khi khách xin video CTS20 (giới thiệu máy, hướng dẫn sử dụng, cách lắp đặt, trải nghiệm thực tế). Sau thẻ CTS20KM hệ thống tự gửi kèm thẻ này — KHÔNG chọn lại" },
  // Lọc tổng: mỗi cỡ 2 phương án, bản thường + bản ECO (chị Trang 2026-12-08 — luật lọc tổng ở lời dặn).
  // anh Dũng chốt 2026-12-03: khách xin tư vấn lọc tổng thì gửi thẻ này rồi mới xin SĐT (NV dùng nhiều nhất với quảng cáo lọc tổng:
  // 673 lượt / 90 ngày). Chữ thẻ làm tròn giá ("250 triệu") → bot gửi chuBot không số; giá niêm yết đúng số nằm trong 4 ảnh.
  { ten: "sosanhwh2", khi: "GỬI khi khách hỏi lọc tổng chung chung (tư vấn lọc tổng, lọc nước gia đình / cả nhà, có những bộ nào, giá các bộ) mà chưa nêu bộ cụ thể. KHÔNG khi khách đã nêu một bộ (→ whproductinfo) hay đã nhận thẻ này trong hội thoại",
    // chị Trang 2026-12-11: cỡ theo số người (nhà mặt đất) / số phòng vệ sinh (chung cư) — cùng luật PHU_HOP_LOC_TONG.
    chuBot: "Đây là 4 giải pháp lọc tổng GE bên em ạ. Nhà mặt đất từ 5 người trở lên, hoặc chung cư từ 3 phòng vệ sinh và nhiều người, thì phù hợp dòng WH30A hoặc WH30A ECO; nhà mặt đất từ 4 người trở xuống, hoặc chung cư 2 phòng vệ sinh, thì phù hợp dòng WH15A hoặc WH15A ECO ạ." },
  { ten: "whproductinfo", khi: "GỬI khi khách hỏi thông tin / giá trọn gói MỘT bộ lọc tổng, hoặc chọn một bộ sau thẻ sosanhwh2: tin 1 WH30A, tin 2 WH30A ECO, tin 3 WH15A, tin 4 WH15A ECO" },
  { ten: "hinhlapdat", khi: "GỬI khi khách lọc tổng xin hình ảnh / kích thước lắp đặt: tin 1 WH30A, tin 2 WH15A, tin 3 WH15A ECO, tin 4 WH30A ECO, tin 5 lắp ngoài trời không tủ che" },
  // Học từ chị Trang 2026-12-08 (hội thoại tag «Chị Trang»): khách lọc tổng muốn tìm hiểu thêm → NV gửi catalogue, playlist; hỏi chi phí duy trì → baotri.
  // baotri: chữ thẻ có số ước tính ("~7.4 triệu/năm", không phải giá Masterdata) → kiểm giá chặn → chuBot không số; số nằm trong ảnh bảng.
  { ten: "loctongplaylist", khi: "GỬI khi khách xin video lọc tổng (giới thiệu, hướng dẫn sử dụng, lắp thực tế, trải nghiệm khách), hoặc khách lọc tổng đã nhận catalogue mà vẫn muốn tìm hiểu thêm" },
  { ten: "baotri", tin: [1], khi: "GỬI khi khách lọc tổng hỏi chi phí vận hành / duy trì / bảo trì hằng năm, tiền muối hoàn nguyên, chi phí thay vật liệu lọc tính theo năm",
    chuBot: "Dạ em gửi anh/chị ước tính tổng chi phí vận hành/bảo trì hàng năm của 4 bộ lọc tổng (gồm muối hoàn nguyên, bảo trì và chia nhỏ chi phí hao mòn lõi lọc theo từng năm). Chi tiết từng hạng mục chi phí anh/chị xem trong bảng ảnh giúp em nhé ạ!" },
  // Chung.
  { ten: "catalogue", khi: "GỬI khi khách xin catalogue / tài liệu sản phẩm, hoặc khách đã nhận giá và nói để tìm hiểu / nghiên cứu / tham khảo thêm (chị Trang gửi catalogue ngay lúc đó). KHÔNG khi đã gửi trong hội thoại" },
  { ten: "baohanh", khi: "GỬI khi khách hỏi chính sách bảo hành: tin 1 máy lọc uống (để bàn / âm tủ), tin 2 lọc tổng" },
  { ten: "sanxuat", khi: "GỬI khi khách hỏi máy của hãng nào, sản xuất ở đâu, xuất xứ, hàng chính hãng không" },
  { ten: "quatangPOU", khi: "GỬI khi khách hỏi không lấy quà thì có được trừ tiền / giảm thêm không. KHÔNG khi khách chỉ hỏi quà gì (→ thẻ khuyến mãi của máy đó)" },
];

/** Thẻ NV gửi KÈM ngay sau một thẻ (học từ NV 2026-12-07: CTS20KM → CTS20playlist 75 lượt, cách ~6 giây). Hệ thống tự thêm, model không chọn. */
export const THE_KEM: Readonly<Record<string, string>> = { CTS20KM: "CTS20playlist" };
/** Thẻ kèm cần gửi sau `ten`, hoặc null nếu không có / hội thoại đã có tin thẻ kèm (so theo link, không có link thì 40 chữ đầu). */
export function theKem(ten: string, tinHoiThoai: readonly string[]): string | null {
  const kem = THE_KEM[ten];
  const chu = kem ? NOI_DUNG_THE[kem]?.[0]?.chu : undefined;
  if (!kem || !chu) return null;
  const dau = chu.match(/https?:\/\/\S+/)?.[0] ?? chu.slice(0, 40);
  return tinHoiThoai.some((m) => m.includes(dau)) ? null : kem;
}

/** Thẻ đã có trong hội thoại: tin đầu của thẻ (chữ bot gửi hoặc chữ gốc NV gửi bằng trả lời nhanh) — so 40 chữ đầu. */
export function daGuiThe(ten: string, tinHoiThoai: readonly string[]): boolean {
  const dau = [theCua(ten)?.chuBot, NOI_DUNG_THE[ten]?.[0]?.chu].filter((c): c is string => Boolean(c)).map((c) => c.slice(0, 40));
  return tinHoiThoai.some((m) => dau.some((d) => m.includes(d)));
}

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
