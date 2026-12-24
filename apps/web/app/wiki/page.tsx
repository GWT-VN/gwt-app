import { ChatBap } from "@/components/khung/ChatBap";
import { OTimWiki } from "@/components/wiki/WikiShell";

/** Trang chủ wiki = hỏi đáp với Bắp (CEO 22/12). Duyệt bài: menu phòng ban; tìm theo chữ: ô tìm góc phải. */
export default function WikiHome() {
  // Cao = vùng nội dung của KhungApp: chừa 10 (viền khung) · ≤767 chừa thanh trên 53.
  return <main className="h-[calc(100dvh-10px)] max-md:h-[calc(100dvh-53px)]"><ChatBap phai={<OTimWiki />} /></main>;
}
