# Đề xuất: menu CSKH quy về Khách, việc cần làm về khu Việc (15/12/2026)

> Trạng thái: **đề xuất, chờ CEO duyệt.** Chưa sửa code.
> Đi cùng hướng đã chốt: "một trang KH đủ tab" (30/11, 02/12) và OOUX (02/12, `2026-12-02-nghien-cuu-ooux.md`).

## 1. Vì sao app cũ nhiều bảng

Tra lịch sử commit `main` + spec gốc `docs/specs/2026-07-12-gwt-customer-care-design.md` §6:

- Lộ trình chia **theo bảng dữ liệu** (Phase 0 khách/máy/BH → 1 ticket → 2 nhóm lỗi → 3 lõi/bảo trì/nước). Mỗi phase xong
  = thêm **một màn danh sách của bảng đó** (vd commit 29/07 "trang /bao-tri — lịch bảo trì đến hạn từ v_maintenance_due").
- Spec gọi app là **"ops app" kiểu Retool**: công cụ quản trị, mỗi bảng một màn.
- Màn đầu tiên (15/07) là **Máy đã lắp** (data Odoo = 1.594 serial). Bảng **Khách hàng** tới **31/07** mới có.
- Dọn data Odoo một lần thành mục menu cố định: Khách cần dọn (15/07), Gộp khách trùng (20/08), Soát kênh (31/08).
- Sales là repo riêng, gộp 19/08 → bảng khách thứ hai `/sales/khach`.

→ Khu CSKH hiện **21 mục menu** (đếm `lib/khung/ban-do-menu.ts`, người đủ quyền), phần lớn xoay quanh một khách.

## 2. Nguyên tắc

1. **Mỗi đối tượng một mục menu**, các cách lọc là **tab view** trong bảng đó — không thành mục menu riêng.
   (HubSpot: menu Contacts · Companies · Deals · Tasks, mỗi bảng có tab view "All / My / …" — `2026-12-02-rea-hubspot-crm.md` §3.1, §6.
   Intercom: view = bộ lọc lưu sẵn có số đếm — `2026-11-30-rea-intercom-luong-cskh.md` §2.1.)
2. **Bấm dòng bất kỳ → trang khách đúng tab** (ticket → tab Máy & ticket mở sẵn ticket; máy → pill máy đó). Không dựng trang
   chi tiết rời mới.
3. **Việc cần làm (của nhiều khách) nằm ở khu Việc; nguồn của việc nằm ở trang khách** (CEO 15/12: "work mới là chỗ giữ các
   công việc cần làm như ticket… nguồn ticket thì đi theo từng KH"). Ticket, máy, lịch lõi, lượt bảo trì là **nguồn** — xem và
   sửa trong trang khách. Khu Việc là **một hàng đợi**: mỗi việc gắn về nguồn của nó; bấm việc → trang khách đúng tab.
   Khuôn đã có: `work.auto_rule` (đang có 3 luật: ticket mở quá 4 giờ chưa ai nhận · máy lắp chưa kích hoạt BH · lượt bảo trì
   tới hạn 7 ngày) + `work.task_link` (gắn `customer_code`, `ticket_code`, `serial`, `maintenance_plan_id`).
4. **Thao tác không phải danh sách** (Đăng ký BH, Gán lịch KT, Lên lịch & gói, So sánh gộp) → **nút** trên bảng/trang liên quan,
   mở hộp/trang thao tác; không nằm ở menu.
5. Danh mục / báo cáo không thuộc khách (kho serial, mã lỗi, kênh) → giữ riêng, gom một nhóm.

## 3. Menu đề xuất (CSKH 21 mục → 2; khu Việc thêm Lịch)

```
Việc
  Việc của tôi          view: Hôm nay · Quá hạn · Sắp tới        (gồm việc tự sinh từ nguồn)
  Bảng team             view theo nguồn: Ticket · Kích hoạt BH · Bảo trì · Thay lõi · Chuyến KT
  Lịch                  chuyến kỹ thuật + lượt bảo trì trên lịch · view Map khách
                        nút: Gán lịch kỹ thuật · Lên lịch & gói
  Việc tự sinh          quản lý luật (giữ)

CSKH
  Khách hàng            view: Tất cả · Cần dọn · Nghi trùng · Kênh cần soát      nút: + Khách
                        trang khách = nguồn: máy & ticket · lõi · bảo trì · hồ sơ nước · đơn · nhật ký
  Danh mục ▸            Kho serial · Danh mục lỗi · Báo cáo lỗi · Kênh / đối tác
```

- **Tìm theo mã** (mã ticket, serial, SĐT): ô tìm của bảng Khách hàng tìm cả mã ticket và serial → ra đúng khách, mở đúng tab.
  Thay cho việc phải vào bảng Ticket / Máy đã lắp chỉ để tra một mã.
- Kỹ thuật viên: giữ "Lịch của tôi". View/nút ẩn theo đúng quyền đang gác mục menu tương ứng.

## 4. Bảng chuyển từng mục cũ

| Mục cũ | Về đâu | Ghi chú |
|---|---|---|
| Tổng quan | Việc › **Việc của tôi** | cùng câu hỏi "hôm nay làm gì" |
| Ticket | **nguồn** trong trang khách (tab Máy & ticket) + mỗi ticket mở tự sinh một Việc ở Việc › Ticket | CEO chốt A 15/12 |
| Khách hàng | **Khách hàng** › Tất cả | |
| Khách cần dọn | Khách hàng › view **Cần dọn** | gộp tab "Cần xin SĐT" đang có + thiếu địa chỉ (đo 15/12: 71 trùng, +4 chỉ thiếu địa chỉ) |
| Gộp khách trùng | Khách hàng › view **Nghi trùng** | trang So sánh hai hồ sơ giữ, mở khi bấm một cặp; nút "Gộp với hồ sơ khác" trên trang khách |
| Soát kênh khách | Khách hàng › view **Kênh cần soát** | 2 tab con (Người điền / Còn trống) → bộ lọc Kênh của view |
| Kênh / đối tác | Danh mục › Kênh / đối tác | |
| Máy đã lắp | Danh mục › Kho serial › tab **Đã lắp** | tab này đã có cột Máy + Khách (15/12) |
| Kho serial | Danh mục › Kho serial | |
| Đăng ký BH | nút **Kích hoạt BH** trong trang khách (thẻ máy) và trên việc "Kích hoạt BH" | |
| Chờ kích hoạt BH | Việc › **Kích hoạt BH** (luật `bh_cho_kich_hoat` đã có) | |
| Lịch thay lõi | Việc › **Thay lõi** (luật mới) · lịch lõi xem trong trang khách | |
| Lịch bảo trì | Việc › **Bảo trì** (luật `bao_tri_toi_han` đã có) + Việc › Lịch | |
| Hồ sơ nước | trang khách | dữ liệu của một khách |
| Map khách | Việc › Lịch › view **Map khách** | |
| Lên lịch & gói · Gán lịch KT | nút trên Việc › **Lịch** | |
| Xem lịch kỹ thuật | Việc › **Lịch** | chuyến KT là một loại Việc (OOUX 02/12) |
| Báo cáo lỗi · Danh mục lỗi | Danh mục | |
| Danh sách người | Quản trị | chỉ người sửa danh sách |
| *(Sales)* Khách hàng | về **Khách hàng** chung | chờ đợt 2 DB (bảng khách tổng Masterdata, CEO chốt 02/12) |

URL cũ (`/ticket`, `/khach`, `/khach/kenh`, `/bh-cho-kich-hoat`, `/loi`, `/bao-tri`…) **chuyển hướng** sang đúng chỗ mới để
link/bookmark cũ không gãy. `/ticket/<mã>` → trang khách, tab Máy & ticket mở sẵn ticket đó.

## 5. Làm theo lát (mỗi lát tự demo được)

1. ✅ *(15/12)* **Khách hàng**: view Cần dọn · Nghi trùng · Kênh cần soát; ô tìm nhận mã ticket/serial; bỏ 3 mục menu; chuyển hướng URL cũ.
   (Không phụ thuộc câu hỏi nào bên dưới.)
2. ✅ *(16/12 — luật `ticket_mo`, `thay_loi_toi_han`, lượt bảo trì là việc con theo gói; migration `work_20`/`work_21` chưa áp prod)* **Việc ← nguồn**: luật tự sinh mỗi ticket mở một Việc (chốt A), đóng ticket → việc xong + thay lõi đến hạn; view theo nguồn ở Bảng team; bấm việc → trang
   khách đúng tab.
3. ✅ *(16/12 — Lịch về khu Việc; lượt bảo trì chưa xếp hiện ô viền đứt ở lịch tháng + điều phối, bấm → Gán lịch điền sẵn. Map khách = màn ghép Asana↔khách, dời sang lát 4; Hồ sơ nước chờ CEO)* **Việc › Lịch**: chuyến KT + lượt bảo trì + Map + 2 nút; Hồ sơ nước vào trang khách.
4. ✅ *(17/12 — menu CSKH = Ticket (giữ, CEO chốt) · Khách hàng · nhóm tạm **Theo dõi** (Tổng quan, Máy đã lắp, Chờ kích hoạt BH, Lịch bảo trì, Lịch thay lõi — CEO chốt "bổ sung rồi chuyển": chỗ mới đủ tính năng trang nào thì chuyển hướng trang đó) · **Danh mục** (Kho serial, Danh mục lỗi, Báo cáo lỗi, Hồ sơ nước mọi khách, Kênh / đối tác); Danh sách người → Quản trị; Đăng ký BH = nút ở Kho serial; Map + Lên lịch = menu ⋯ ở Lịch; nước một khách = dòng trong ô Bảo trì tab Insight)* **Dọn menu CSKH**: bỏ Tổng quan, Ticket, Máy đã lắp, Chờ kích hoạt, Lịch lõi, Lịch bảo trì…; Danh mục; rà quyền từng view.

## 6. Cần CEO chốt

1. **Ticket hiện ở khu Việc thế nào?** → **CEO chốt A (15/12)**: mỗi ticket đang mở = một Việc.
   - **A (khuyên):** mỗi ticket đang mở tự sinh **một Việc** gắn ticket đó, giao cho CS phụ trách; đóng ticket → việc tự xong.
     Việc ticket có hạn, nhắc, người nhận như mọi việc khác; dùng đúng khuôn `auto_rule` + `task_link` đang có.
   - **B:** khu Việc hiện thẳng danh sách ticket đang mở, không tạo Việc riêng. Ít đồng bộ hơn, nhưng ticket không có hạn/nhắc
     của Việc, và một hàng đợi lẫn hai kiểu dòng.
2. **Hồ sơ nước** trong trang khách → **CEO chốt 17/12: trong tab Insight** (làm thành dòng trong ô Bảo trì).
3. **Kho serial** → **CEO chốt 17/12: Danh mục CSKH.**
