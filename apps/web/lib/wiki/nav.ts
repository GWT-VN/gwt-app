import type { ChangWiki } from "@/components/wiki/WikiShell";
import type { MucBanDo } from "../khung/ban-do-menu";
import { TRANG_MKT } from "../marketing/nav";
import { SAN_PHAM, TAI_LIEU } from "./data/san-pham";
import type { BaiTaiLieu } from "./kieu";

export type TrangWiki = {
  href: string;
  ten: string;
  moTa: string;
  /** Bản AI tổng hợp, chưa đối chiếu nguồn (hạng D) — thẻ gắn nhãn "Chưa kiểm nguồn". */
  chuaKiem?: boolean;
  /** Hình vẽ HDSD cho thẻ (lối tắt của Kỹ thuật). Bài có tranh thì khai ở `TRANH` (may.ts). */
  hinh?: string;
};
/** Một khối thẻ trong màn phòng ban. `ma` = neo `#…` trên màn đó. */
export type KhoiWiki = { ma: string; ten: string; trang: TrangWiki[] };
export type PhongWiki = {
  ma: string; ten: string; moTa: string; href: string;
  khoi: KhoiWiki[];
  /** Lối tắt sang trang thuộc phòng khác: hiện thẻ ở đây, còn menu, đường dẫn và ô tìm vẫn tính cho phòng gốc. */
  loiTat?: KhoiWiki[];
};

const doi = (khu: string, b: BaiTaiLieu): TrangWiki => ({
  href: `/wiki/${khu}/${b.slug}`,
  ten: b.tieuDe,
  moTa: b.moTa || b.nguon,
  chuaKiem: b.hang === "D" || undefined,
});
const bai = (khu: string, loc: (b: BaiTaiLieu) => boolean = () => true): TrangWiki[] =>
  (TAI_LIEU.find((k) => k.khu === khu)?.bai ?? []).filter(loc).map((b) => doi(khu, b));

const VE_KHACH = ["Khách hàng", "Thị trường"];
const PHAN_KY_THUAT = [
  { slug: "huong-dan-khach", ten: "Lắp & sử dụng", moTa: "Lắp đặt, đấu nối, thay lõi", hinh: "lap-voi" },
  { slug: "loi-xu-ly", ten: "Lỗi & xử lý", moTa: "Mã trên vòi, cách xử lý, khi nào cử kỹ thuật", hinh: "den-than" },
  { slug: "an-toan", ten: "An toàn", moTa: "Việc phải làm và không được làm khi lắp", hinh: "khoa-nuoc" },
];

/**
 * Cây Wiki: menu chia theo PHÒNG BAN, nội dung là thẻ bên trong màn của phòng (CEO 22/12, thay bản "4 nhóm theo việc" cùng
 * ngày). Menu, màn phòng ban, trang chủ, đường dẫn, bài trước / sau và ô tìm đều đọc từ ĐÂY.
 *
 * Thư mục `content/wiki/tai-lieu/<khu>/` và link của bài KHÔNG đổi theo phòng: link đã nằm trong chat, dấu trang.
 * Thả thêm `.md` vào thư mục cũ là bài tự vào đúng phòng. Bài kiến thức nền có `nhom` lạ rơi vào "Nước & công nghệ lọc".
 */
export const PHONG_WIKI: PhongWiki[] = [
  {
    ma: "san-pham", ten: "Sản phẩm", moTa: "Mọi máy đang bán và kiến thức về nước", href: "/wiki/san-pham",
    khoi: [
      { ma: "may", ten: "Máy", trang: SAN_PHAM.map((sp) => ({ href: `/wiki/san-pham/${sp.ma}`, ten: sp.ten, moTa: "Hỏi đáp, lắp đặt, lỗi, được nói gì với khách" })) },
      { ma: "nuoc-loc", ten: "Nước & công nghệ lọc", trang: bai("kien-thuc-nen", (b) => !VE_KHACH.includes(b.nhom) && b.nhom !== "Marketing") },
    ],
  },
  {
    ma: "marketing", ten: "Marketing", moTa: "Cách làm video, luật, số liệu, kịch bản", href: "/wiki/marketing",
    khoi: [
      { ma: "cach-lam", ten: "Cách làm", trang: [...TRANG_MKT.cachLam, ...bai("marketing"), ...bai("kien-thuc-nen", (b) => b.nhom === "Marketing")] },
      { ma: "luat", ten: "Luật & kiểm duyệt", trang: TRANG_MKT.luat },
      { ma: "so-lieu", ten: "Số liệu & ca mẫu", trang: TRANG_MKT.soLieu },
      { ma: "kich-ban", ten: "Kịch bản đã quay", trang: bai("kho-video") },
    ],
  },
  {
    ma: "sales", ten: "Sales", moTa: "Quy trình bán, tư vấn, hiểu khách", href: "/wiki/sales",
    khoi: [
      { ma: "ban-hang", ten: "Bán hàng", trang: bai("sales") },
      { ma: "khach-hang", ten: "Khách hàng & thị trường", trang: bai("kien-thuc-nen", (b) => VE_KHACH.includes(b.nhom)) },
    ],
  },
  { ma: "cskh", ten: "CSKH", moTa: "Trực fanpage, trả lời khách", href: "/wiki/cskh", khoi: [{ ma: "cskh", ten: "Trực fanpage", trang: bai("cskh") }] },
  {
    ma: "ky-thuat", ten: "Kỹ thuật", moTa: "Lắp đặt, lỗi, an toàn theo từng máy", href: "/wiki/ky-thuat", khoi: [],
    loiTat: SAN_PHAM.map((sp) => ({
      ma: sp.ma, ten: sp.ten,
      trang: PHAN_KY_THUAT.filter((p) => sp.phan.some((x) => x.slug === p.slug && x.coNoiDung)).map((p) => ({
        href: `/wiki/san-pham/${sp.ma}/phan/${p.slug}`, ten: p.ten, moTa: p.moTa,
        hinh: sp.hinh?.find((h) => h.src.endsWith(`/${p.hinh}.webp`))?.src,
      })),
    })).filter((k) => k.trang.length > 0),
  },
  { ma: "van-hanh", ten: "Vận hành", moTa: "Phân công việc văn phòng", href: "/wiki/van-hanh", khoi: [{ ma: "van-hanh", ten: "Văn phòng", trang: bai("van-hanh") }] },
  { ma: "tai-chinh", ten: "Tài chính", moTa: "Thanh toán, hoàn ứng", href: "/wiki/tai-chinh", khoi: [{ ma: "tai-chinh", ten: "Chi phí", trang: bai("tai-chinh") }] },
  { ma: "chung", ten: "Chung toàn công ty", moTa: "Văn hoá, công cụ, thư mục Drive", href: "/wiki/cong-viec-chung", khoi: [{ ma: "chung", ten: "Ai cũng cần biết", trang: bai("cong-viec-chung") }] },
];

export const phongCua = (khu: string) => PHONG_WIKI.find((p) => p.href === `/wiki/${khu}`);

/** Bài trước / sau trong cùng khối thẻ mà người đọc vừa mở. */
export function keBen(href: string): { truoc?: TrangWiki; sau?: TrangWiki } {
  for (const { trang } of PHONG_WIKI.flatMap((p) => p.khoi)) {
    const i = trang.findIndex((t) => t.href === href);
    if (i >= 0) return { truoc: trang[i - 1], sau: trang[i + 1] };
  }
  return {};
}

/** Mọi trang của Wiki kèm phòng chứa nó — đầu vào đường dẫn của WikiShell. Màn phòng ban tự nó không có đường dẫn. */
export const duongDanWiki = (): ChangWiki[] => PHONG_WIKI.flatMap((p) => p.khoi.flatMap((k) =>
  k.trang.map((t) => ({ ten: t.ten, href: t.href, phong: { nhan: p.ten, href: p.href } }))));

/** Menu khu Wiki trong menu app: chỉ phòng ban, không liệt kê bài hay máy (CEO 22/12) — thêm nội dung thì menu không dài ra. */
export const menuWiki = (): MucBanDo[] => [
  { id: "/wiki", ten: "Trang chủ Wiki", href: "/wiki" },
  ...PHONG_WIKI.map((p) => ({ id: `wiki:${p.ma}`, ten: p.ten, href: p.href, khop: p.khoi.flatMap((k) => k.trang.map((t) => t.href)) })),
];
