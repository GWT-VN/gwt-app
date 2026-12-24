# SPEC tổng quan nghiệp vụ — Khách hàng (thực trạng 02/12/2026)

Cây nghiệp vụ đi từ Khách: mỗi nhánh là một phần nội dung gắn với khách; `⇢` = tác động sang khu khác.
✅ = code đã làm · ❌ = chưa làm (phải làm tay / chưa có) · 📄 = mới có trong tài liệu/thiết kế.
Nguồn: kiểm code nhánh `rework/v2.0.0` (`apps/web/app/actions.ts`, `lib/*`, `db/*`) + docs repo; chi tiết file:dòng ở mục cuối.

```
Khách  (hồ sơ CSKH · mã KH-YYMM-NNNN · nối khách Sales qua customer_code)
├─ 0. Thông tin khách
│   ├─ Hồ sơ: tên · SĐT chính · địa chỉ · tỉnh · ghi chú · cờ "cần xin lại SĐT"
│   │   trạng thái: đã duyệt → đã xoá (xoá mềm) · tạo mới vào thẳng "đã duyệt"
│   │   luật: chặn trùng 9 số cuối SĐT · sửa/xoá qua hàng chờ duyệt (TCS áp thẳng)
│   │   ⇢ Sales: khớp SĐT khách Sales thì tự gắn mã Sales                ✅
│   │   ⇢ Sales: sửa hồ sơ CS không sửa ngược khách Sales                 ❌
│   ├─ Liên hệ / SĐT phụ (tên · vai trò · Zalo · ghi chú) — dùng chung với Sales ✅
│   ├─ Địa chỉ phụ (nhà · công ty · nơi lắp)
│   │   ⇢ Máy: KHÔNG tự đổi địa chỉ lắp; chỉ đổi khi tạo chuyến KTV + tick "khách chuyển địa chỉ" ❌
│   ├─ Thông tin công ty (tên cty · MST · người đại diện) — có dữ liệu, hồ sơ v2 chưa hiện
│   ├─ Nguồn khách (dấu vết hệ thống, không gõ tay)
│   ├─ Kênh bán (danh mục kênh dùng chung Sales; tự nhận theo đơn đầu)  ✅
│   └─ Đối tác / đại lý của khách                                       📄 chưa dựng
│
├─ 1. Sản phẩm đã mua (máy theo serial)
│   │   trạng thái máy: đang dùng ↔ thu hồi
│   │   trạng thái serial: tồn kho → đã lắp → bảo trì / thu hồi bảo hành
│   ├─ 1.1 Lắp máy / đăng ký bảo hành / lắp bộ combo / kích hoạt khi chưa có serial
│   │   luật: chặn serial đang thuộc khách khác · chặn mã lõi/vật tư
│   │   ⇢ Serial: đặt "đã lắp" + ghi sự kiện                              ✅
│   │   ⇢ Bảo hành: kích hoạt, tính mốc toàn máy + mốc lõi                ✅
│   │   ⇢ Kho: xuất kho máy                                                ❌ (bot kho ghi tay)
│   │   ⇢ Sales: gắn với đơn hàng                                          ❌
│   │   ⇢ Bảo trì: tự tạo gói bảo trì                                      ❌
│   ├─ 1.2 Bảo hành (1–1 serial: ngày bắt đầu · hết BH máy · hết BH lõi)
│   │   ngày bắt đầu = ngày lắp người dùng nhập (trống → hôm nay); đổi máy kế thừa mốc cũ
│   │   trạng thái (tính ra): chưa kích hoạt / còn BH / hết BH
│   │   hàng chờ kích hoạt: máy đã lắp chưa kích hoạt + đơn chép từ Google Sheet loại Máy chưa lắp đủ ✅
│   │   (đơn tạo trên app `sales_orders` KHÔNG vào hàng chờ)                ❌
│   │   ⇢ Việc: tự sinh việc "BH chờ kích hoạt"                           ✅
│   ├─ 1.3 Thu hồi / đổi máy / xoá máy
│   │   ⇢ Serial + bảo hành: máy mới nhận mốc BH máy cũ                   ✅
│   │   ⇢ Kho: nhập trả máy thu hồi                                        ❌
│   │   ⇢ Bảo trì: huỷ/chuyển gói của máy                                  ❌
│   ├─ 1.4 Ticket lỗi → các lần lỗi
│   │   ticket bắt buộc có khách · mỗi ticket n máy + mã lỗi · n lần lỗi · ghi chú · tệp
│   │   trạng thái: Mở / Xong / Huỷ (spec 17/11 Mới→Đang xử lý→Chờ→Chờ khách→Đóng 📄 chưa làm)
│   │   ├─ Chi phí · vật tư · thu phí · đổi máy (dòng mục trong ticket)
│   │   │   ⇢ Doanh số CSKH: mục có tính phí cộng vào doanh số theo tháng ✅
│   │   │   ⇢ Kho: thay linh kiện/vật tư từ kho thì kho trừ theo           ❌
│   │   │   ⇢ Máy/BH: dòng "đổi máy" chuyển chủ máy + bảo hành             ❌ (chỉ ghi log)
│   │   │   ⇢ Kế toán: hoá đơn / công nợ                                   ❌ (khu kế toán chưa gộp)
│   │   └─ ⇢ Việc: tự sinh việc "ticket chưa có người nhận"               ✅
│   └─ 1.5 Bảo trì định kỳ / thay lõi
│       gói bảo trì (hợp đồng / tặng nội bộ) → các lượt (hạn · ngày làm · số đo nước trước/sau)
│       luật: chỉ tạo gói khi khách có ≥1 máy đã kích hoạt BH · làm xong đề xuất dời lượt sau
│       ├─ Thay lõi (theo serial) ⇢ tính hạn thay lõi kế tiếp               ✅
│       ├─ ⇢ Kho: thay lõi / vật tư lấy từ kho thì kho trừ theo            ❌
│       ├─ ⇢ Thu phí lượt bảo trì                                          ❌
│       └─ ⇢ Việc: tự sinh việc "bảo trì tới hạn"                          ✅
│
├─ 2. Chuyến kỹ thuật viên (hẹn → xong / huỷ; mỗi chuyến n việc)
│   ⇢ việc "bảo trì" xong  → tự đánh xong lượt bảo trì                    ✅
│   ⇢ việc "thay lõi" xong → tự ghi lần thay lõi                          ✅
│   ⇢ việc "ticket" xong   → ticket tự chuyển Xong                        ✅
│   ⇢ việc "lắp máy" xong  → kích hoạt BH / serial đã lắp / xuất kho      ❌
│   ⇢ việc "thu tiền" xong → ghi tiền                                     ❌
│
├─ 3. Đơn hàng / doanh số (khu Sales — hồ sơ khách Sales riêng, nối qua mã Sales)
│   trạng thái hàng: Mới → … → Đã lắp → Hoàn thành / Hoàn hàng / Huỷ (chọn tay)
│   trạng thái tiền: Chờ cọc → Đã cọc → … → Đã thu đủ (chọn tay)
│   ⇢ Bảo hành: đơn loại Máy (Sheet + tạo trên app) vào hàng chờ kích hoạt  ✅ (23/12)
│   ⇢ Giao máy xong: khách có SĐT tự có / tự nối hồ sơ CSKH (thiếu SĐT → nút) ✅ (23/12, `cs_quet_sales_sang_cskh`)
│   ⇢ Kho: phiếu xuất kho                                                  ❌
│   ⇢ Kỹ thuật: lịch lắp / chuyến KTV                                      ❌
│   ⇢ Bảo trì: gói bảo trì từ dòng dịch vụ bảo trì                         ❌
│   ⇢ Kế toán                                                              ❌
│   ⇢ Hồ sơ khách CSKH: khối "Đơn hàng" đang viết cứng 0, không link qua lại ❌
│
└─ 4. Việc · duyệt · gộp · xoá · xuất dữ liệu
    ├─ Việc gắn khách (gắn tay, hoặc tự sinh 15 phút/lần từ 3 luật ở trên)
    │   ⇢ xong việc cập nhật ngược ticket / bảo trì                        ❌
    │   ⇢ hồ sơ khách hiện việc của khách                                  ❌
    ├─ Hàng chờ duyệt sửa / xoá (chờ duyệt → đã duyệt / từ chối)
    ├─ Gộp khách (đề xuất → duyệt; kéo theo máy · ticket · bảo trì)         ✅
    │   không bao giờ ghép tự động (lệnh CEO)
    └─ Xuất danh sách khách có SĐT/địa chỉ → phải được duyệt               ✅
```

## Điểm cần anh quyết (gom từ các nhánh ❌)

1. **Kho tự trừ khi thay hàng** — hiện KHÔNG có đường nào tự cập nhật kho: lắp máy, thay lõi, vật tư trong ticket, bảo trì, thu hồi đều phải ghi kho tay (bot kho / màn `/kho`). Kho nằm ở Masterdata; muốn tự trừ cần nối mã hàng ticket/lõi ↔ sổ kho và chọn kho xuất.
2. **Một hồ sơ khách hay hai** — khách CSKH và khách Sales là hai bảng, chỉ nối qua mã Sales; đơn hàng không hiện bên CSKH.
3. **Dòng "đổi máy" trong ticket** có nên chuyển chủ máy + bảo hành luôn (thay vì chỉ ghi log)?
4. **Chuyến KTV "lắp máy" / "thu tiền"** xong có tự kích hoạt BH / ghi tiền không.
5. **Trạng thái ticket** theo spec 17/11 (5 bước) hay giữ Mở/Xong/Huỷ (+ trạng thái kiểu Notion đang làm ở Masterdata).

## Đã chốt 02/12 — Loại khách + lượt bán (làm cùng đợt 2 gộp khách về Masterdata)

- **Một hồ sơ khách.** Loại khách tự suy: có máy hoặc có đơn → **CSKH** (xanh, chỉ đọc, không đổi về Sales); chưa mua → **Sales** (tím).
- **Lượt bán** = mỗi lần Sales chăm khách để bán (như deal CRM): mở → đổi trạng thái (Mới · Quan tâm · Đã gửi báo giá…) → đóng "Đã mua" (thêm 1 đơn) hoặc "Không mua". Khách đã mua mua lại = lượt "Bán lần n" (n = số đơn + 1), không tạo khách mới.
- **Không tự mở lượt cho mọi khách đã mua.** Mở theo tín hiệu thật: bot thấy khách nhắn hỏi mua (Pancake) → mở; có đơn mới (Sheet Sales / đơn hàng) → đóng "Đã mua"; quá X ngày im → nhắc Sales hoặc đóng "Không mua". Sales vẫn mở tay được (chip "＋ Bán thêm").
- **Lưu:** bảng lượt bán trên Masterdata (schema module GWT-App, khoá ngoại về `customers`) để bot đọc/ghi được. Hiện bản demo trên trang `/khach/<mã>` chỉ giữ trên trang, F5 là mất (`components/khach/LoaiKhach.tsx`).
- Còn mở: X ngày bao nhiêu; bot đóng "Không mua" tự động hay chỉ nhắc.

## Lệch giữa code và tài liệu (để biết, chưa sửa)

- Khách mới tạo thẳng "đã duyệt" nhưng màn `/dang-ky-bh` vẫn ghi "chờ admin duyệt".
- Quyền `cs.khach.gop` và `cs.bao_tri.duyet_plan` khai báo mà không chỗ nào kiểm.
- HANDOFF ghi Sales có "khách 360" (máy/BH/ticket) nhưng code cố ý ẩn (lệnh CEO 22/08).
- Thẻ lưu ý khách có đặc tả 17/11, chưa có code.
- Đối tác/đại lý: thiết kế duyệt 22/08, chưa dựng (chỉ có tên đại lý trên máy).
- Hàm thu hồi máy `thuHoiMay` (actions.ts:3614) có nhưng không màn nào gọi.
- Sơ đồ tương tác chi tiết từng luồng (ai bấm, màn, bảng, DB): https://claude.ai/artifact/E8FR4oHgEN31SshvgeU56D
- Đang chạy 2 nguồn: hồ sơ v2 ĐỌC Masterdata, mọi thao tác GHI vẫn vào DB cũ → sửa xong chưa thấy ngay cho tới lần chép sau.

## Dẫn chứng chính (file:dòng, `apps/web/`)

- Không có ghi kho ngoài khu Kho: chỉ `app/kho/actions.ts` gọi `lib/kho/ghi.ts`; DB Masterdata không có trigger nối kho với ticket/bảo trì (kiểm 02/12).
- Tạo khách `da_duyet`: `app/actions.ts:3970-3975` · chặn trùng SĐT `:3946-3955`.
- Mục ticket chỉ insert `ticket_muc`: `app/actions.ts:4237` · doanh số `db/cs/migrations/42_ticket_muc_ngay_thu_phi.sql`.
- Chuyến KTV xong: `app/actions.ts:2071-2104` (lượt bảo trì · thay lõi · ticket Done).
- Lắp máy / serial / bảo hành: `app/actions.ts:3411`, `:3464-3505`, `:4016-4071`, đổi máy `:3640-3690`.
- Nguồn đọc/ghi: `lib/cskh/nguon.ts:9-15`.
- Việc tự sinh: `db/work/migrations/work_03_tu_sinh_viec.sql:53-62`.
