import { chuThuong } from "./tach";

/**
 * Kiểu dữ liệu Product Wiki. Dùng chung cho script sinh dữ liệu và cho các trang.
 *
 * Nguồn sự thật là `content/wiki/san-pham/<mã>/pkb.md`; file này chỉ mô tả hình dạng
 * mà `tools/scripts/sync-wiki-sanpham.mjs` bóc ra.
 */

/** Nhóm gốc của một Phần trong `pkb.md` (script bóc ra). Trang máy không chia theo nhóm này nữa — xem `TAB_MAY`. */
export type MaNhom = "ky-thuat" | "san-pham" | "truyen-thong" | "quan-ly" | "xuong-song";

export type Phan = {
  so: number;
  slug: string;
  ten: string;
  nhom: MaNhom;
  coNoiDung: boolean;
  noiDung: string;
};

export type Fact = {
  /** `F-C17` */
  ma: string;
  /** Chữ cái nhóm dữ kiện trong Phần 1: A…M */
  nhom: string;
  tenNhom: string;
  duKien: string;
  giaTri: string;
  nguon: string;
  /** A · B · C · D · E · X — mã đã chuẩn hoá để lọc. Rỗng nếu không suy ra được. */
  hang: string;
  /** Nguyên văn ô "Hạng" — có dòng ghi "mâu thuẫn" thay vì một chữ cái. */
  hangGoc: string;
  /** 🟢 🟡 🔵 🔴 — rỗng nếu không tìm thấy nhãn nào. */
  congBo: string;
};

export type HinhBai = { phan: string; sau: string; src: string; rong: number; cao: number; chuThich: string };

export type SanPham = {
  ma: string;
  ten: string;
  tenDayDu: string;
  loai: string;
  kieuLap: string;
  maNoiBo: string;
  maNSX: string;
  phienBanPKB: string;
  capNhat: string;
  trangThai: string;
  tomTat: string;
  anh: string | null;
  /** Ô số ở tab Tổng quan. `ma` = dữ kiện nguồn, phải là 🟢 (có test đối chiếu với bảng số liệu). */
  noiBat?: { ma: string; nhan: string; so: number; donVi: string }[];
  /** Hình lối tắt ở tab Tổng quan: bấm hình là tới đúng chỗ trong tab. */
  loiTat?: { ten: string; moTa: string; src: string; den: string }[];
  /** Hình chèn sau tiêu đề `sau` (id của tiêu đề) trong phần `phan`. Để riêng khỏi `pkb.md` vì file đó dùng chung với Marketing Kit. */
  hinh?: HinhBai[];
  /** Bìa + mục lục, phần trước `# PHẦN 0`. */
  bia: string;
  phan: Phan[];
  facts: Fact[];
};

/**
 * Tab của trang một máy (CEO chốt 22/12: "Một trang, tab theo câu hỏi"). Mỗi tab trả lời một câu hỏi của người đọc, tên
 * bằng lời thường; mỗi Phần của `pkb.md` nằm ở ĐÚNG MỘT tab. `slug` = đường `/phan/<slug>`; `tra-cuu` là bảng lọc riêng.
 * Bảng sự thật ("nguồn chân lý duy nhất") có tab "Tra số liệu" luôn hiện, không lặp vào từng nhóm như trước.
 */
export const TAB_MAY: { ten: string; trang: { ten: string; slug: string }[] }[] = [
  { ten: "Tổng quan", trang: [{ ten: "Tổng quan", slug: "" }] },
  { ten: "Hỏi đáp", trang: [{ ten: "Hỏi đáp", slug: "hoi-dap" }] },
  { ten: "Lắp & sử dụng", trang: [{ ten: "Lắp & sử dụng", slug: "huong-dan-khach" }] },
  { ten: "An toàn", trang: [{ ten: "An toàn", slug: "an-toan" }] },
  { ten: "Lỗi & xử lý", trang: [{ ten: "Lỗi & xử lý", slug: "loi-xu-ly" }] },
  { ten: "Được nói gì", trang: [{ ten: "Quy tắc nói", slug: "quy-tac-claim" }, { ten: "Nguyên liệu viết bài", slug: "nguyen-lieu-mkt" }] },
  { ten: "Tra số liệu", trang: [{ ten: "Lọc nhanh", slug: "tra-cuu" }, { ten: "Bảng đầy đủ", slug: "bang-su-that" }] },
  { ten: "Đào tạo", trang: [{ ten: "Đào tạo", slug: "dao-tao" }] },
  { ten: "Nguồn", trang: [{ ten: "Cách dùng hồ sơ", slug: "chi-dan" }, { ten: "Đối chiếu nguồn", slug: "doi-chieu-nguon" }] },
];

export type TabMay = { ten: string; trang: { ten: string; href: string }[] };

/** Tab của một máy, bỏ phần chưa có nội dung (máy mới soạn dở vẫn mở được, không có tab rỗng). */
export function tabCuaMay(sp: SanPham): TabMay[] {
  const co = new Set(["", "tra-cuu", ...sp.phan.filter((p) => p.coNoiDung).map((p) => p.slug)]);
  const goc = `/wiki/san-pham/${sp.ma}`;
  return TAB_MAY.map((t) => ({
    ten: t.ten,
    trang: t.trang.filter((x) => co.has(x.slug)).map((x) => ({ ten: x.ten, href: !x.slug ? goc : x.slug === "tra-cuu" ? `${goc}/tra-cuu` : `${goc}/phan/${x.slug}` })),
  })).filter((t) => t.trang.length > 0);
}

/**
 * Trong `pkb.md` các phần gọi nhau bằng số ("đọc **Phần 2** trước"), còn trang máy chỉ có tên tab → đổi số thành link mang
 * tên tab. Bảng sự thật (Phần 1) trỏ về bảng lọc nhanh. Riêng "Cách dùng hồ sơ" tự giải thích bộ số nên giữ nguyên.
 */
export function doiSoPhan(sp: SanPham, slug: string): string {
  const md = (sp.phan.find((p) => p.slug === slug)?.noiDung ?? "").replace(/^# PHẦN .*\n/, "").replace(/^#{2,4} .+$/gm, chuThuong);
  if (slug === "chi-dan") return md;
  const tab = tabCuaMay(sp);
  return md.replace(/Phần (\d)(?!\d)/g, (goc, so) => {
    const s = sp.phan.find((p) => p.so === Number(so))?.slug;
    const t = tab.find((x) => x.trang.some((y) => y.href.endsWith(`/${s}`)));
    const y = t?.trang.find((x) => x.href.endsWith(`/${s}`));
    if (!t || !y) return goc;
    return s === "bang-su-that" ? `[${t.ten}](${t.trang[0].href})` : `[${y.ten}](${y.href})`;
  });
}

/** Nhãn công bố → nghĩa + màu, dùng chung mọi nơi hiển thị. */
export const CONG_BO: Record<string, { ten: string; giaiThich: string; lop: string }> = {
  "🟢": { ten: "Công bố", giaiThich: "Được nói với khách, được lên hình, lên landing page.", lop: "cb-xanh" },
  "🟡": { ten: "Có điều kiện", giaiThich: "Nói được nhưng phải đúng câu chữ ở tab Được nói gì.", lop: "cb-vang" },
  "🔵": { ten: "Nội bộ", giaiThich: "Nhân viên biết để tư vấn; không đưa lên tài liệu xuất bản, không đọc số cho khách.", lop: "cb-xanh-duong" },
  "🔴": { ten: "Cấm", giaiThich: "Không được nói dưới bất kỳ hình thức nào.", lop: "cb-do" },
};

/** Hạng tin cậy → nghĩa. */
export const HANG: Record<string, string> = {
  A: "Ghi trong HDSD chính hãng đi kèm máy",
  B: "Tài liệu chính hãng khác (deck NSX, mô tả chứng nhận)",
  C: "Tài liệu kỹ thuật nội bộ hoặc cấp họ máy — có thể khác bản đang bán",
  D: "Tài liệu VN chưa truy được nguồn gốc",
  E: "Suy luận số học của người soạn — không phải công bố của hãng",
  X: "Đã xác định là SAI, phải gỡ khỏi mọi tài liệu",
};

/** Một bài tài liệu dạng trang (khu không phải Sản phẩm). */
export type BaiTaiLieu = {
  slug: string;
  tieuDe: string;
  /** A · B · C · D — hạng tin cậy của nguồn. Rỗng nếu chưa xếp hạng. */
  hang: string;
  /** Nhóm để gom bài trong trang danh sách. Rỗng = không gom. */
  nhom: string;
  nguon: string;
  /** Một dòng "bài này nói gì" — hiện ở trang chủ và trang danh sách. Rỗng thì danh sách hiện `nguon`. */
  moTa: string;
  thuTu: number;
  noiDung: string;
};

export type KhuTaiLieu = { khu: string; bai: BaiTaiLieu[] };

/** Độ tin của BÀI (`hang` trong frontmatter — thang của docs/wiki-cap-nhat.md 3.4), bằng lời thường. */
export const TIN_CAY_BAI: Record<string, string> = {
  A: "Chính thức",
  B: "Tài liệu của hãng",
  C: "Tài liệu nội bộ",
  D: "Chưa kiểm nguồn",
};
