export type TrangMkt = { href: string; ten: string; moTa: string };

/** Trang CÔNG CỤ của phòng Marketing (Next có route riêng), chia theo việc. Bài `.md` ghép thêm ở lib/wiki/nav.ts. */
export const TRANG_MKT: Record<"cachLam" | "luat" | "soLieu", TrangMkt[]> = {
  cachLam: [
    { href: "/wiki/marketing/khung/5a", ten: "Chiến lược 5A", moTa: "Video này làm nhiệm vụ gì: phủ, uy tín, niềm tin, chốt hay hero" },
    { href: "/wiki/marketing/khung/paast", ten: "Khung PAAST", moTa: "Thẻ 5 chữ để viết và chấm từng video" },
    { href: "/wiki/marketing/khung/quy-trinh", ten: "Quy trình sản xuất", moTa: "Từ chuẩn bị quay tới làm việc với editor ngoài" },
    { href: "/wiki/marketing/khung/seci", ten: "SECI playbook", moTa: "Cách chạy buổi review để cả team cùng giỏi lên" },
  ],
  luat: [
    { href: "/wiki/marketing/khung/luat-sua", ten: "Luật sửa content", moTa: "Nguyên tắc sửa kịch bản rút ra từ các buổi review" },
    { href: "/wiki/marketing/luat", ten: "Luật QC & nguồn", moTa: "Luật quảng cáo, dẫn nguồn, tuân thủ trước khi đăng" },
  ],
  soLieu: [
    { href: "/wiki/marketing/du-lieu/phan-tich-video", ten: "Phân tích video", moTa: "Video viral đã mổ: hook, câu kết, câu kêu gọi" },
    { href: "/wiki/marketing/du-lieu/phan-tich-sau", ten: "Phân tích chuyên sâu", moTa: "Cấu trúc theo mốc, cơ chế phễu, cách áp cho GWT" },
    { href: "/wiki/marketing/du-lieu/kho-hook", ten: "Kho hook / CTA", moTa: "Hook, câu kêu gọi, câu kết dùng lại được" },
    { href: "/wiki/marketing/du-lieu/video-ideas", ten: "Ý tưởng video", moTa: "Ý tưởng đã ghi cho GWT" },
    { href: "/wiki/marketing/du-lieu/ads-results", ten: "Kết quả Ads", moTa: "Chi phí và hiệu quả Facebook Ads theo tuần" },
    { href: "/wiki/marketing/kho-case", ten: "Kho case WIN / FAIL", moTa: "Các ca đã chấm, ghi rõ điểm sai và hướng sửa" },
    { href: "/wiki/marketing/phan-tich-kenh/bs-phuc", ten: "Phân tích kênh BS Phúc", moTa: "Cách kênh giữ chân người xem và kích bình luận" },
  ],
};
