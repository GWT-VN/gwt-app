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

## Chạy thật (bật 03/11/2026 17:02 giờ VN)
- launchd `com.gwt.bap.khonx` mỗi 5 phút → `node admin/kho/nx-chay.mjs chay`; nhật ký `logs/com.gwt.bap.khonx.log`;
  trạng thái `~/Bots/.state/kho-nx.json` (mốc bật + tin đã ghi). Mỗi lượt:
  1. Học tên đã soát: cột "Mã đúng" ở tab "Ghép tên gọi" → `wh_alias` ("BỎ QUA" = không ghi). KHÔNG dùng gợi ý tạm.
  2. Đọc kênh 3 ngày gần nhất (không sớm hơn mốc bật): tin mới của 2 anh kỹ thuật → ghi `wh_master` + thả ✅/⏳/❌;
     tin sửa → xoá dòng cũ, ghi lại; tin xoá → huỷ dòng.
  3. Tin ⏳ đã duyệt hết mã → đổi ✅.
  4. Đồng bộ các tab sổ trên Sheet (áp ô "Mã duyệt" / "SL đếm").
- Chỉ ghi tin MỚI từ mốc bật. Tồn đầu kỳ chưa chốt → chưa ghi bù 06/08 → 03/11. Ghi bù có chủ đích: `node admin/kho/nx-chay.mjs chay --tu 2026-08-06`.
- Tắt: `launchctl bootout gui/$(id -u)/com.gwt.bap.khonx`.

## Ảnh kèm tin
Ảnh trong tin kho + ảnh gửi thành tin riêng của cùng người trong ±15 phút (ghép vào tin kho gần nhất, `nx-so.mjs ghepAnh`) →
Google Drive (OAuth ai@gwt.vn) `Ảnh kho NX (bot)` [`/TEST` khi chế độ test] `/MM-YYYY/DD-MM-YYYY_<Nhập|Xuất>_<người>_<mã tin>/01.jpg…`;
link thư mục ghi vào `wh_master.image_folder_url` (mọi dòng của tin) → cột "Ảnh" ở tab Nhật ký / Chờ duyệt. Ảnh gửi SAU lượt ghi
được up bổ sung ở lượt kế. Đã up gì lưu trong `~/Bots/.state/kho-nx.json` (không up trùng).

## Chế độ test / thật (`kenh/kho-nx.json`)
- **03/11/2026 17:30: đang TEST** — đọc kênh **Kho test** `1566765911690575983`, tin của MỌI người, dòng sổ gắn nhãn
  `test_batch = kenh-test` (vẫn hiện trên Sheet / app / tồn để thấy kết quả). Phiên Bắp ở kênh test đã bỏ lệnh ghi kho
  serial (`kenh/kho.json` kenh_ids = []), lời dặn kênh chỉ hướng dẫn cú pháp.
- **Chuyển sang thật:** `node admin/kho/nx-chay.mjs don-test` (xoá sạch dòng nhãn test; tên đã học giữ lại) → sửa
  `kenh/kho-nx.json` `che_do` thành `"that"`. Lượt sau bot tự đặt mốc mới = lúc đổi, chỉ đọc kênh kho NX, chỉ tin 2 anh kỹ thuật.

## Còn lại
1. Anh Dũng / chị Hiền điền "Mã đúng" ở tab "Ghép tên gọi" (càng nhiều → càng ít dòng chờ duyệt).
2. Chốt tồn đầu kỳ (ghi bù hay kiểm kê lại).
