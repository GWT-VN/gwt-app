# Kho máy theo serial — hướng dẫn dùng

## Cho anh em kỹ thuật / thủ kho (nhắn trong kênh kho)

Gọi Bắp (@Bắp hoặc bắt đầu tin bằng "Bắp") rồi nhắn như bình thường, **không cần đúng thứ tự**. Chỉ cần có: làm gì · máy nào
(serial) · từ đâu → đến đâu · để làm gì. Thiếu gì Bắp hỏi lại.

| Nhắn | Bắp hiểu |
|---|---|
| `Bắp nhập NX 2 CTD50 mới, SN A001 A002` | Nhập hàng mới về kho NX, 2 máy CTD50, tình trạng mới |
| `Bắp mang A001 sang cơ sở X test nước, anh Nam giữ` | Xuất tạm đi test nước; máy vẫn của công ty; anh Nam phụ trách |
| `Bắp A001 về NX rồi, máy cũ, chờ kiểm tra` | Nhận lại về NX, đã qua sử dụng, chờ kiểm tra |
| `Bắp xuất A002 đi quay tại địa điểm Y` | Xuất tạm đi quay |
| `Bắp chuyển A003 ra HCM` | Điều chuyển NX → HCM |
| `Bắp bán A004 cho anh Hùng Hà Đông` | Xuất bán (rời tồn, hồ sơ máy vẫn giữ) |
| `Bắp A001 đang ở đâu?` | Tra hồ sơ + hành trình máy |

Bắp đăng **bản xem trước** (chưa ghi). Đúng thì trả lời **xác nhận** vào tin đó. Người xác nhận phải có quyền kho; nếu anh
không có quyền, thủ kho/anh Dũng trả lời "xác nhận" vào bản xem trước. Ghi xong Bắp báo mã giao dịch + link bảng theo dõi.
- Ngày nghiệp vụ mặc định là **ngày gửi tin (giờ VN)**; làm hôm trước thì ghi rõ "ngày 28/10".
- Sửa/xoá tin sau khi đã xác nhận KHÔNG sửa phiếu. Sai thì nhắn Bắp "sửa …" (cần lý do) hoặc báo chị Hiền.
- Lõi lọc, phụ kiện (hàng theo số lượng) vẫn ghi như cũ ở Portal — kênh này chỉ cho máy có serial.
- Bắp báo "⏳ chờ đồng bộ" = đã ghi rồi, chỉ bảng Sheet chưa cập nhật; nhắn "Bắp đồng bộ lại kho".

## Cho chị Hiền (kiểm kê + sửa dữ liệu)

**Kiểm kê nhiều máy — dùng tab "Nháp kiểm kê" trên Google Sheet:**
1. Mỗi máy một dòng: `Đợt` (vd `KK-NX-2026-11`, cả đợt dùng một tên) · `Kho` (NX/HCM) · `Serial` · `Model` (mã, vd CTD50NG) ·
   `Tình trạng` (mới / đã qua sử dụng / hỏng / đã tân trang / chưa xác nhận) · `Ghi chú`.
   Máy đếm được mà **không có/không đọc được serial**: để trống Serial, ghi số máy vào `SL chưa serial`. Không bịa serial.
2. Nhắn `Bắp nạp kiểm kê KK-NX-2026-11`. Dòng sai → cột "Trạng thái nạp" ghi lỗi, sửa rồi nạp lại (nạp lại cùng serial không bị trùng).
3. Bắp báo đối chiếu: máy mới, sai vị trí / tình trạng / model, máy hệ thống có mà không đếm thấy, và từng model "khởi tạo số dư
   đầu kỳ" hay "đối soát" (đếm đủ thì không cộng thêm).
4. Đồng ý thì nhắn `Bắp áp kiểm kê KK-NX-2026-11, lý do …` → xem bản tóm tắt → trả lời **xác nhận**.

**Sửa sai** (serial gõ nhầm, sai model / tình trạng / vị trí): nhắn Bắp, vd `Bắp sửa serial A002 thành A002X, lý do gõ thiếu`.
Lịch sử máy giữ nguyên; mọi lần sửa lưu người, giờ, lý do, trước/sau. Các tab khác trên Sheet **chỉ để xem** — sửa trên đó
không vào hệ thống.

## Bảng theo dõi (Google Sheet)

Sheet "Kho máy GWT – theo dõi" (`1etncdbnKDQg2jIsJjc556pvT1HI0HTrKnMbNDeRr4d0`, đặt ở `kenh/kho.json`). Tab đầu **📘 Hướng dẫn** có
cú pháp nhắn Bắp + mẫu tin (mẫu tin nằm trong `admin/kho/dinh-dang-sheet.mjs`, test kiểm bot hiểu đúng từng câu). Định dạng
(màu, ô chọn Kho/Tình trạng ở Nháp kiểm kê, khoá cảnh báo tab chỉ xem) do `node admin/kho/dinh-dang-sheet.mjs <sheet_id>`
dựng — chạy lại bao nhiêu lần cũng được; Sheet mới: `--tao-moi "<tên>"`. Lệnh chỉ đổi định dạng, không đổi dữ liệu/tiêu đề.

| Tab | Xem gì |
|---|---|
| Giao dịch | Mỗi máy trong mỗi lần nhập/xuất/chuyển/kiểm kê một dòng: ngày nghiệp vụ, ghi nhận lúc, loại, mục đích, model, serial, từ → đến, tình trạng trước/sau, người giao/nhận/phụ trách, người đề xuất/xác nhận, link tin Discord |
| Danh sách máy | Mỗi máy một dòng (ID máy cố định): tình trạng, trạng thái, sở hữu, đang ở đâu, trong/ngoài kho, phương án |
| Tồn kho | Theo model · địa điểm · tình trạng; tách trong kho / máy công ty đang ở ngoài; dòng "chưa định danh" = máy trong sổ chưa có serial |
| Kiểm kê | Mỗi đợt × model: tồn sổ trước, đếm có serial, đếm chưa serial, chênh lệch, loại, máy không đếm thấy, lý do, người xác nhận |
| Máy cần xử lý | Máy cũ / hỏng / chờ kiểm tra / bảo hành / bảo trì / có phương án (sửa, refurbish, đề xuất thanh lý) |
| Nháp kiểm kê | Chỗ chị Hiền nhập kiểm kê (bot chỉ đọc + ghi cột trạng thái) |

Muốn ghi chú riêng: thêm cột BÊN PHẢI các cột của bot hoặc tab riêng — bot không đụng tới. Đừng đổi tên tiêu đề cột của bot
(bot sẽ dừng đồng bộ để khỏi ghi lệch).
