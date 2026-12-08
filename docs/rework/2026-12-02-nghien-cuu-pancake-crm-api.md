# Nghiên cứu: Pancake / Pancake CRM API — AI tự ghi chú khách được tới đâu

Ngày đọc: 2026-12-02. Chỉ nguồn chính chủ Pancake. Không đăng nhập, không gọi API thật.

## Kết luận

1. **Pancake (pages.fm) ghi được bằng API:** ghi chú khách (tạo/sửa/xoá), gắn/bỏ tag hội thoại, sửa tên · SĐT · giới tính · ngày sinh khách. **Không** có trường tuỳ biến khách, **không** có "ghi chú hội thoại" riêng (ghi chú gắn vào khách, không gắn hội thoại).
2. **Có webhook chính thức** (`messaging`, `conversation`…) → bot không cần quét định kỳ; mỗi page bật webhook tốn 1 slot gói; không có chữ ký xác thực, chỉ có IP nguồn.
3. **Pancake CRM có API** (liệt kê bảng, đọc, tạo, sửa bản ghi, tạo bảng, lịch sử) bằng `api_key`, nhưng tài liệu sơ sài: không nêu host, không nêu body request, không nêu cách chỉ định bản ghi khi sửa → phải thử thật trước khi tin.
4. Pancake CRM tự tạo Contact khi có inbox mới / để lại SĐT / bấm quảng cáo / bình luận, đồng bộ tag. **Không thấy** nguồn chính chủ nói CRM tự lưu nội dung chat hay AI tóm tắt vào Contact → nỗi đau "chat không vào hồ sơ" chưa có lời giải sẵn.
5. AI của Pancake chính chủ: API trả `sentiment_analysis` (cảm xúc) theo hội thoại; Botcake AI = chatbot bán hàng/qualify lead. Không thấy tính năng "AI tóm tắt hội thoại thành ghi chú" → muốn có phải tự làm (bot mình đọc tin → LLM tóm tắt → ghi note/tag qua API).

## Bảng việc

| Việc | Pancake API làm được? | Endpoint | Nguồn |
| --- | --- | --- | --- |
| Đọc tin nhắn | Có | `GET /pages/{page_id}/conversations/{conversation_id}/messages` (base `https://pages.fm/api/public_api/v1`, phân trang `current_count`, 30 tin/lượt) | [1] [2] |
| Nhận webhook tin mới | Có | Cấu hình URL trong Settings → Tools của page (cần admin); event `messaging` gửi `data.conversation` + `data.message` (`from.page_customer_id`, `message`, `inserted_at`…) | [3] |
| Ghi ghi chú khách | Có (chỉ chữ + id) | `POST` / `PUT` / `DELETE /pages/{page_id}/page_customers/{page_customer_id}/notes` — body `message`; sửa/xoá cần `note_id` (POST không trả id; lấy từ `notes[].id` của GET khách) | [1] [2] |
| Gắn/bỏ tag | Có (tag **hội thoại**) | `POST /pages/{page_id}/conversations/{conversation_id}/tags` — body `action` = `add`/`remove`, `tag_id`; danh sách tag `GET /pages/{page_id}/tags` | [1] [2] |
| Sửa trường khách | Một phần | `PUT /pages/{page_id}/page_customers/{page_customer_id}` — `changes`: `name`, `phone_numbers`, `gender`, `birthday`. Không có trường tuỳ biến | [2] |
| Tạo/sửa Contact Pancake CRM | Có trên giấy, **chưa xác nhận** chi tiết | `POST` / `PUT /shops/<SHOP_ID>/crm/<TABLE_NAME>/records?api_key=…` — host, body, cách chọn bản ghi khi PUT không được ghi | [5] [6] [7] |
| Ghi cột tuỳ biến CRM | **Chưa xác nhận** | Ví dụ phản hồi dùng tên cột làm khoá (`"Address"`, `"Email"`…) → đoán body cũng theo tên cột; `POST /shops/<SHOP_ID>/crm/tables` tạo bảng, body không ghi | [6] [8] |

Ghi thêm:

- Giới hạn: **5 call / giây / page**, vượt → HTTP 429 [1].
- `page_access_token` không hết hạn trừ khi tạo lại; `access_token` user tối đa 90 ngày [1].
- `export_data` = xuất hội thoại **từ quảng cáo**, không phải xuất toàn bộ [1].
- Tag hội thoại có cờ `is_lead_event` [2] (ý nghĩa chưa xác nhận).
- Lịch sử bản ghi CRM (`GET …/crm/<TABLE_NAME>/history`) chỉ thấy đổi trường (`field_label`, `old`, `new`), không thấy chat/ghi chú [9].
- Pancake POS (`https://pos.pages.fm/api/v1`) có `GET …/customers/{CUSTOMER_ID}/load_customer_notes`, `POST …/create_note`, `PUT …/customers/{CUSTOMER_ID}` (ví dụ có `tags`, `notes`) — chỉ liên quan nếu lấy POS làm hồ sơ khách [10].

## Webhook Pancake — điểm cần biết

| Mục | Nội dung | Nguồn |
| --- | --- | --- |
| Event | `messaging`, `conversation` (gán, tag, đã xem; có `version` chống lệch thứ tự), `subscription`, `post`, `connect_status` | [3] |
| Xác thực | Không có secret/chữ ký; chỉ IP nguồn `203.171.22.6` → phải allowlist IP + coi payload là dữ liệu không tin cậy | [3] |
| Giao | Có thể trùng → xử lý idempotent theo `request_id`; trả 200 < 5 giây | [3] |
| Bị treo | Trong 30 phút lỗi > 80% **và** ≥ 300 lần lỗi → tạm dừng, phải bật lại tay | [3] |
| Chi phí | Mỗi page bật webhook = +1 slot kết nối trong gói | [3] |

## Pancake CRM — tự động hoá có sẵn

| Tính năng | Làm gì | Có giải nỗi đau "chat không vào Contact"? | Nguồn |
| --- | --- | --- | --- |
| Bản ghi tự động | Tạo bản ghi khi inbox mới, để lại SĐT lần đầu, bấm quảng cáo, bình luận; đồng bộ tag; cập nhật khi đổi nhân viên phụ trách | Không — tạo Contact, không nói lưu nội dung chat | [11] |
| Tạo contact trong giao diện Pancake | Bên phải hội thoại: "Thông tin" (có ô Note, đính ảnh) + "Tạo mới" chọn bảng Contact / Customer Data, **nhập tay** | Không — vẫn tay | [12] |
| Đồng bộ bản ghi | Đổi trạng thái → chép bản ghi sang bảng khác (vd Liên hệ → Lịch hẹn) | Không | [13] |
| Webhook và API Key | Chỉ thấy tên mục trong Cấu hình → Cấu hình ứng dụng; không có tài liệu event/payload | Chưa xác nhận | [4] |

## AI có sẵn của Pancake

| Thứ | Chính chủ nói gì | Nguồn |
| --- | --- | --- |
| Sentiment hội thoại | `MessagesResponse.extra_info.sentiment_analysis` (`emotion`, `intensity`, `confidence`, `reasoning`) | [2] |
| Botcake AI | Chatbot bán hàng: trả lời tự động, "qualify leads instantly with AI", chuyển người thật, tích hợp "CRM System"; "Free to start" — giá cụ thể không ghi | [14] |
| Bảng giá Pancake | Không liệt kê tính năng AI; có "Tự động nhận dạng số điện thoại, địa chỉ", "Tích hợp tổng đài, lịch sử cuộc gọi & ghi âm" | [15] |
| AI tóm tắt hội thoại → ghi chú | **Không tìm thấy** trong nguồn chính chủ | — |

## Hệ quả cho GWT (đề xuất, chưa chốt)

- Đường ít rủi ro nhất: webhook `messaging` → bot mình gom tin theo hội thoại → LLM tóm tắt → `POST …/notes` + gắn tag qua API Pancake (đã có tài liệu đủ). SĐT/tên → `PUT page_customers`.
- Trường lead (Hotness, Trạng thái, Thời điểm liên lạc tiếp theo…) **không có chỗ ghi trong Pancake Inbox**; chỉ có ở Pancake CRM mà API CRM chưa đủ tài liệu → hoặc thử API CRM trên một bảng thử, hoặc giữ CRM lead trong app mình (khoá nối `page_customer_id` / SĐT).

## Chưa xác nhận

- Host API Pancake CRM; body request tạo/sửa bản ghi; cách chỉ định bản ghi khi `PUT`; ghi cột tuỳ biến theo tên hay id; mã `type` cột. Link tài liệu CRM `api-docs.pancake.vn` nay chuyển sang trang Open API của POS [4] [10].
- Webhook của Pancake CRM (event, payload).
- CRM có tự lưu nội dung chat / log tin nhắn vào Contact hay không.
- Nút "CRM | POS" ở khung chat: nguồn chỉ tả khung phải "Thông tin" + "Tạo mới" [12], không nói tên nút.
- Giá Botcake AI; mọi tính năng AI tóm tắt của Pancake.
- `docs.pancake.vn` (tài liệu API cũ) lỗi chứng chỉ hết hạn ngày đọc → dùng `developer.pancake.biz` thay.

## Nguồn

1. Pancake API Docs (tổng quan, token, rate limit, danh sách endpoint) — https://developer.pancake.biz/
2. OpenAPI REST chính chủ — https://developer.pancake.biz/openapi/openapi.yaml
3. OpenAPI Webhook chính chủ — https://developer.pancake.biz/openapi/webhook.yaml
4. Pancake CRM — V. Tích hợp API — https://pancake-crm.gitbook.io/pancake-crm_en/v.-tich-hop-api
5. Pancake CRM — 5.1 List of tables — https://pancake-crm.gitbook.io/pancake-crm_en/v.-tich-hop-api/5.1-list-of-tables
6. Pancake CRM — 5.3 Create Record — https://pancake-crm.gitbook.io/pancake-crm_en/v.-tich-hop-api/5.3-create-record
7. Pancake CRM — 5.4 Update Record — https://pancake-crm.gitbook.io/pancake-crm_en/v.-tich-hop-api/5.4-update-record
8. Pancake CRM — 5.5 Create Table — https://pancake-crm.gitbook.io/pancake-crm_en/v.-tich-hop-api/5.5-create-table
9. Pancake CRM — 5.7 Record History — https://pancake-crm.gitbook.io/pancake-crm_en/v.-tich-hop-api/5.7-record-history
10. Pancake POS Open API — Customer — https://pos.pancake.vn/developers/api/en/customer
11. Pancake CRM — 4.3 Bản ghi tự động — https://pancake-crm.gitbook.io/pancake-crm_en/iv.-cau-hinh/4.3-ban-ghi-tu-dong
12. Pancake CRM — 2.5 Create contact, Create appointment — https://pancake-crm.gitbook.io/pancake-crm_en/ii.-pancake/2.5.-create-contact-create-appointment
13. Pancake CRM — 4.2.3 Đồng bộ bản ghi — https://pancake-crm.gitbook.io/pancake-crm_en/iv.-cau-hinh/4.2-cau-hinh-ung-dung/4.2.3-dong-bo-ban-ghi
14. Botcake AI Agent — https://botcake.io/features/Botcake-AI-Agent
15. Pancake — Bảng giá — https://pancake.vn/pricing
