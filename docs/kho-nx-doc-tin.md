# Bot đọc kênh kho Nguyễn Xiển → sổ kho v2

Anh Dũng chốt 03/11/2026: **không gọi Bắp**. 2 anh kỹ thuật (Ngọc Bình, DPLinh) nhắn trong kênh kho NX
(`1484056527173062737`) như vẫn quen; bot tự đọc và ghi sổ số lượng `wh_master` (kho v2, DB GWT-Masterdata) — cùng sổ mà
Portal "Duyệt kho", khu Kho app và Sheet đọc. Không serial (luồng serial tạm dừng ở NX).

## Cú pháp (đo trên 142 tin thật 04→11/2026)
```
<ngày> kho xuất | kho nhập | kho nhận            (nhiều đoạn trong 1 tin; ngày có thể ở dòng riêng phía trên)
Tên hàng : SL [đơn vị] [lý do / cho ai]          kiểu anh Bình
SL tên hàng [(lý do)] / - SL tên hàng            kiểu anh Linh
Tên hàng SL [đơn vị]                              (vd "Kép ren 1/2 10 cái")
```
Đo trên tin thật: 144 phiếu, 275 dòng hàng, 68 dòng có lý do (bộ tách kho v2 cũ: 0), 10 dòng thật sự thiếu số lượng.

## Mã nguồn
| File | Việc |
|---|---|
| `shopee/kho-nx-doc.mjs` | Tách tin → đoạn (nhập/xuất, ngày) + dòng hàng (tên, SL, lý do, ghi chú). Thuần. Test 17 bài. |
| `admin/kho/nx-so.mjs` | Dòng hàng → dòng `wh_master` đúng khuôn kho v2. Tên đã học (`wh_alias`) → `approved` (tự vào sổ); tên lạ → `need_review` + gợi ý `search_catalog`; tên trong danh sách bỏ qua → không ghi. Biểu tượng ✅/⏳/❌. Test 7 bài. |
| `admin/kho/nx-chay.mjs` | Lệnh chạy. `xem-truoc`: đọc kênh từ lần ghi sổ cuối, ghi tab "Xem trước bot" trên Sheet — KHÔNG ghi sổ, KHÔNG thả biểu tượng. |

## Bảng theo dõi
Sheet "Kho máy GWT – theo dõi" `1etncdbnKDQg2jIsJjc556pvT1HI0HTrKnMbNDeRr4d0`: tab Hướng dẫn (cú pháp), "Ghép tên gọi"
(157 cách gọi + mã gợi ý; người soát gõ cột "Mã đúng", "BỎ QUA" = không phải hàng kho), "Xem trước bot".

## Còn lại trước khi chạy thật
1. Anh Dũng soát tab "Xem trước bot" + điền "Mã đúng" ở "Ghép tên gọi".
2. Lệnh `nap-ten-goi` (Mã đúng → `wh_alias`), `chay` (ghi sổ + thả biểu tượng + đọc lại tin đã sửa), lịch launchd 5 phút.
3. Quyết định ghi bù tin 06/08 → nay hay bắt đầu từ kiểm kê mới.
