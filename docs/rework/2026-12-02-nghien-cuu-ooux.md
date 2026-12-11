# Nghiên cứu OOUX (Object-Oriented UX) làm nền cho rework GWT App

*Ngày 2026-12-02. Nguồn chính: bài A List Apart của Sophia V. Prater, trang ooux.com, danh sách tập podcast chính thức, DDD Reference của Eric Evans. Ký hiệu [n] trỏ tới mục Nguồn ở cuối file.*

## Kết luận

- OOUX nghĩa là **định nghĩa đối tượng (danh từ) trước, hành động (động từ) sau**. Đối tượng phải khớp mô hình tư duy của người dùng. Sau đó điều hướng, CTA và template được suy ra từ hệ đối tượng [1][2][3].
- Quy trình là **ORCA**: Objects → Relationships → CTAs → Attributes. Làm qua 4 vòng: Discovery, Requirements, Prioritization, Representation [3][4][5].
- Artifact xác nhận được từ nguồn chính: noun foraging, Nested-Object Matrix, CTA Matrix, Object Map, Object Guide [4][5]. **Cột cụ thể của từng bảng nằm trong khoá học trả phí, không có trên trang công khai, nên chưa xác nhận.**
- Hợp với GWT App vì app có nhiều thứ cùng xoay quanh một đối tượng (Khách ↔ Máy ↔ Ticket ↔ Lịch bảo trì). Nên dùng OOUX cho **khung điều hướng và trang chi tiết**. Các luồng thao tác (tạo ticket, xuất kho) vẫn cần thiết kế luồng riêng, đúng như ALA 2016 nói: làm luồng sau khi đã có đối tượng [2].
- Mục 6 là **bản nháp để CEO sửa**, chỉ dựng từ danh sách domain đã giao, không thêm luật nghiệp vụ.

---

## 1. Nguồn gốc và ý chính

| Điểm | Nội dung | Nguồn |
|---|---|---|
| Bài gốc | "Object-Oriented UX", Sophia V. Prater, A List Apart, 20/10/2015 | [1] |
| Bài tiếp | "OOUX: A Foundation for Interaction Design", ALA, 19/04/2016 | [2] |
| Đối tượng trước hành động | 2015: đặt thiết kế đối tượng trước thiết kế hành động theo trình tự ("putting object design before procedural action design") | [1] |
| Mô hình tư duy | Đối tượng mô phỏng mô hình tư duy của người dùng, tạo "scaffolding for team communication" | [1] |
| Mô hình tư duy gồm gì | 2016 trích Dave Collins: tập đối tượng, hành động trên đối tượng, quan hệ giữa các đối tượng | [2] |
| Lấy danh từ làm trục | ooux.com: "Instead of slicing up a system by verbs, OOUXers slice by nouns" | [3] |
| Nội dung là điều hướng | "The content is the navigation, and it's all in context". Menu trên cùng chỉ là "fire escape" (câu của Val Jencks) | [1] |
| Hệ thống trước template | Template và module tái dùng phải dựa trên hệ đối tượng thật. "Resource before representation" (câu của Mike Atherton) | [1] |
| Vị trí so với quy trình cũ | Bổ sung cho quy trình hiện có, không thay thế | [1] |
| Lý do làm hành động trước là sai | Vẽ luồng trước dễ ra "fuzzy reflection" của mô hình tư duy | [2] |

## 2. Quy trình ORCA, vòng và artifact

### 2a. Quy trình gốc theo ALA (2015–2016) [1][2]

1. **Rút đối tượng từ mục tiêu**: tô đậm danh từ trong brief và ưu tiên danh từ lặp lại. Loại danh từ trừu tượng và các *list-view* như calendar, catalog, map, vì chúng là "fancy list-views of the core object" [1].
2. **Liệt kê thành phần của từng đối tượng**: core content (chữ, ảnh) ghi giấy vàng; metadata (thứ người dùng sẽ sort/filter) ghi giấy đỏ hoặc hồng; đối tượng ghi giấy xanh [1][2].
3. **Lồng đối tượng (nesting)**: đối tượng nào chứa hoặc liên quan đối tượng nào. Bước này vừa định nghĩa quan hệ vừa định nghĩa điều hướng theo ngữ cảnh [1].
4. **Xếp hạng bắt buộc (forced ranking)** thành phần trong từng đối tượng. Thứ hạng là *độ ưu tiên*, không phải bố cục [1].
5. **CTA Inventory low-fi**: giấy xanh lá dán lên đối tượng, khoảng 10–15 phút cho mỗi đối tượng, làm cùng nhóm liên chức năng [2].
6. **CTA Inventory high-fi**: bảng tính. Mỗi CTA ghi vì sao có, ai bấm, nằm ở đâu, độ phức tạp, ưu tiên, câu hỏi mở [2].
7. **Prototype điều hướng theo đối tượng** (clickable), test với người dùng. Sau bước này mới **thiết kế tương tác và luồng** [2].

### 2b. ORCA hiện hành (ooux.com + podcast chính thức)

| Vòng | O (Objects) | R (Relationships) | C (CTAs) | A (Attributes) | Nguồn |
|---|---|---|---|---|---|
| **Discovery** | Noun foraging: tìm đối tượng | Nested-Object Matrix: quan hệ kèm cardinality, định nghĩa điều hướng | CTA Matrix: rà chức năng, tách CTA mạnh và yếu | Object Map: "X-ray" cấu trúc thuộc tính | [4] |
| **Requirements** | Object Requirements, Object Guide | Relationship Requirements | CTA Requirements (object-oriented user stories) | Attribute Requirements | [5] |
| **Prioritization** | Object Prio ("road map" kiểu mới) | Relationship Prioritization | CTA Prioritization ("contra CTAs") | Attribute Prioritization | [5][6] |
| **Representation** | Đặt tên, hình, nhãn ("If users can't name it…") | Relationship Representation (NOM) | CTA Representation: affordance thống nhất giữa các view của đối tượng | chưa xác nhận | [5] |

- Prioritization: cắt bớt và xếp hạng "objects, relationships, CTAs, and attributes" [6].
- Representation: chốt cấu trúc trước khi vẽ màn. Điều hướng phản ánh cách "people mentally move between objects" [6].
- Nguồn thứ cấp nói ORCA có "15 bước". Con số này khớp với ma trận 4 vòng × 4 chữ cộng bước vẽ, nhưng **chưa xác nhận** từ nguồn chính.

### 2c. Artifact

| Artifact | Nguồn chính nói gì | Cột / ai điền |
|---|---|---|
| Noun foraging | Điểm bắt đầu mọi dự án, tìm đối tượng [4] | Cột: chưa xác nhận. Nguồn liệu: brief, mục tiêu [1] |
| Object Guide | Có tập podcast riêng: "Object Guide Strategies…" thuộc Object Requirements [5] | **Cột: chưa xác nhận** |
| Nested-Object Matrix (NOM) | Map quan hệ với cardinality, định nghĩa điều hướng [4]. Prater: khám phá kết nối để màn mở đường điều hướng theo quan hệ thật [7] | Đối tượng xếp trên cả hai trục, ô giao ghi quan hệ: **chưa xác nhận** từ nguồn chính (chỉ có nguồn thứ cấp) |
| CTA Matrix | Rà chức năng, tách CTA mạnh và yếu [4]. Bản ALA 2016 có cột: lý do, ai bấm, ở đâu, độ phức tạp, ưu tiên, câu hỏi mở [2] | Theo ALA: nhóm liên chức năng làm [2]. Ánh xạ đối tượng × vai: chưa xác nhận |
| Object Map | Bước cuối của Discovery, chi tiết cấu trúc thuộc tính [4]. ALA: đối tượng + core content + metadata + nested objects [2] | Cả nhóm cùng làm bằng giấy dán [1][2] |
| Prototype đối tượng | Clickable, test trước khi thiết kế tương tác [2] | — |

## 3. Luật và heuristic

| Luật | Nguồn | Trạng thái |
|---|---|---|
| Phân loại thành phần: core content / metadata (sort, filter) / nested object | [1][2] | xác nhận |
| List-view (lịch, bản đồ, danh mục) **không phải** đối tượng, chỉ là cách trình bày đối tượng | [1] | xác nhận |
| Lồng đối tượng sinh ra cross-link và điều hướng theo ngữ cảnh. Menu chính chỉ là lối thoát | [1] | xác nhận |
| Điều hướng suy ra từ quan hệ ("intuitive navigation paths") | [4][6] | xác nhận |
| CTA gắn vào đối tượng (inventory làm theo từng đối tượng) | [2] | xác nhận |
| CTA có affordance thống nhất qua mọi view của đối tượng | [5] (tập 086) | xác nhận ở mức mô tả tập |
| Đối tượng được thể hiện nhất quán (card, list item, detail) ở mọi nơi | — | **chưa xác nhận** đúng câu chữ. ALA chỉ nói "reusable, interchangeable parts" [1] |
| Tiêu chí "là đối tượng": có instance, có cấu trúc, có mục đích ("SIP") | — | **chưa xác nhận** (không tìm thấy trang công khai) |
| Chọn đối tượng: ưu tiên danh từ lặp lại, loại danh từ trừu tượng | [1] | xác nhận |

## 4. Quan hệ với thực hành khác

| Thực hành | Quan hệ | Nguồn |
|---|---|---|
| DDD: ubiquitous language | Evans: ngôn ngữ dựng quanh domain model, *cả nhóm* dùng trong một bounded context. Object Guide của OOUX đóng vai trò tương tự ở tầng UX (một tên, một định nghĩa) | [8], [1] |
| DDD: bounded context | Ranh giới (thường là subsystem) mà trong đó một model có hiệu lực. OOUX không nêu khái niệm này. GWT nhiều khu thì cần cả hai | [8] |
| DDD: entity | "Not defined primarily by their attributes", có "thread of continuity and identity". Gần với đối tượng OOUX (có instance, sống lâu) | [8] |
| ER modeling | NOM được mô tả là "scalable ERD" | nguồn thứ cấp → **chưa xác nhận** |
| Kỹ sư | Dev vốn map đối tượng và quan hệ, nên OOUX giúp UX ↔ dev cùng ngôn ngữ | [1] |
| Task-first / JTBD | OOUX không bỏ luồng mà **đặt luồng sau** đối tượng [2]. Có tập podcast 080 "OOUX and Jobs to be Done" với Jim Kalbach; nội dung cụ thể **chưa xác nhận** | [2][5] |
| Notion / Airtable | Không thấy nguồn chính OOUX so sánh → **chưa xác nhận** | — |

## 5. Phê bình và giới hạn

- Không tìm thấy phê bình từ nguồn đáng tin. Kết quả tìm kiếm chủ yếu là bài giới thiệu.
- Nguồn chính tự nêu các điểm sau:
  - Tập 074 nói về khoảng cách giữa lý thuyết và dự án thực tế.
  - Tập 088: Prater kể một sai lầm "contradicts a core OOUX principle", liên quan *overlapping objects* [5].
  - Bình luận dưới bài ALA 2016 [2] (người đọc, không phải tác giả) góp ý:
    - "related objects" rõ nghĩa hơn "nested objects";
    - cùng một hành động nên có UI thống nhất giữa các loại đối tượng.
- Suy luận (không phải trích dẫn): OOUX không xử lý luồng nhiều bước, quyền, trạng thái. Các phần đó vẫn cần thiết kế luồng và nghiệp vụ.

---

## 6. Áp vào GWT App — **BẢN NHÁP ĐỂ CEO SỬA**

> Chỉ dựng từ danh sách domain đã giao: khách hàng · máy đã lắp (theo serial, có bảo hành) · ticket hỗ trợ có báo lỗi · kế hoạch/lượt bảo trì và thay lõi lọc · chuyến kỹ thuật · việc · sổ kho · đơn bán. Không thêm luật nghiệp vụ. Tên tiếng Việt là đề xuất.

### 6a. Object guide (nháp)

| # | Đối tượng | Định nghĩa 1 dòng |
|---|---|---|
| 1 | **Khách hàng** | Người hoặc tổ chức mua và dùng máy của GWT |
| 2 | **Máy** (máy đã lắp) | Một chiếc máy cụ thể, nhận diện bằng serial, đang ở chỗ một khách, có bảo hành |
| 3 | **Ticket** | Một yêu cầu hỗ trợ của khách, kèm báo lỗi |
| 4 | **Kế hoạch bảo trì** | Lịch bảo trì định kỳ của một máy |
| 5 | **Lượt bảo trì** | Một lần bảo trì thực tế, có thể gồm thay lõi lọc |
| 6 | **Chuyến kỹ thuật** | Một chuyến đi của kỹ thuật viên |
| 7 | **Việc** | Một đầu việc giao cho người |
| 8 | **Phiếu kho** (dòng sổ kho) | Một lần nhập hoặc xuất hàng ghi vào sổ kho |
| 9 | **Đơn bán** | Một đơn bán hàng cho khách |

Ứng viên **không** tách thành đối tượng (theo luật list-view [1]): "Sổ kho" là danh sách Phiếu kho, "Lịch" là cách xem Lượt bảo trì hoặc Chuyến. Bảo hành có thể là thuộc tính của Máy (xem câu hỏi mở).

### 6b. Nested-object matrix (nháp): hàng = trang chi tiết, cột = đối tượng hiện lồng trong đó

| Trang chi tiết ↓ / hiện → | Khách | Máy | Ticket | KH bảo trì | Lượt BT | Chuyến | Việc | Phiếu kho | Đơn bán |
|---|---|---|---|---|---|---|---|---|---|
| **Khách** | — | ✓ | ✓ | ? | ✓ | ? | ? | — | ✓ |
| **Máy** | ✓ | — | ✓ | ✓ | ✓ | ? | ? | ? | ✓ (đơn đã bán máy) |
| **Ticket** | ✓ | ✓ | — | — | ? | ✓ | ✓ | ? | — |
| **KH bảo trì** | ✓ | ✓ | — | — | ✓ | — | — | — | — |
| **Lượt BT** | ✓ | ✓ | ? | ✓ | — | ✓ | ? | ? (lõi lọc xuất kho) | — |
| **Chuyến** | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | ? | — |
| **Việc** | ? | ? | ✓ | — | ? | ✓ | — | — | ? |
| **Phiếu kho** | — | ? | — | — | ? | — | — | — | ✓ |
| **Đơn bán** | ✓ | ✓ | — | — | — | — | ? | ✓ | — |

✓ = đề xuất (CEO sửa) · ? = phụ thuộc câu hỏi mở · — = không đề xuất.

### 6c. CTA ví dụ (nháp)

| Đối tượng | CTA |
|---|---|
| Khách | Tạo khách · Gắn máy · Mở ticket · Tạo đơn bán |
| Máy | Xem bảo hành · Mở ticket cho máy · Lập kế hoạch bảo trì |
| Ticket | Ghi báo lỗi · Giao việc · Xếp vào chuyến · Đóng ticket |
| KH bảo trì | Tạo lượt kế tiếp · Đổi chu kỳ |
| Lượt BT | Ghi thay lõi lọc · Hoàn tất |
| Chuyến | Thêm điểm đến (ticket/lượt BT) · Bắt đầu · Kết thúc |
| Việc | Giao người · Đổi trạng thái · Hoàn tất |
| Phiếu kho | Ghi nhập · Ghi xuất |
| Đơn bán | Tạo đơn · Xuất kho cho đơn |

### 6d. 3 thuộc tính mỗi đối tượng (nháp)

| Đối tượng | Thuộc tính |
|---|---|
| Khách | tên · số điện thoại · địa chỉ |
| Máy | serial · model · hạn bảo hành |
| Ticket | mô tả lỗi · trạng thái · ngày mở |
| KH bảo trì | chu kỳ · ngày kế tiếp · máy |
| Lượt BT | ngày · lõi lọc đã thay · kỹ thuật viên |
| Chuyến | ngày · kỹ thuật viên · danh sách điểm đến |
| Việc | tiêu đề · người làm · hạn |
| Phiếu kho | loại nhập/xuất · mặt hàng · số lượng |
| Đơn bán | khách · ngày · tổng tiền |

### 6e. Câu hỏi mở cho CEO

1. **Lần lỗi**: là đối tượng riêng (một ticket có nhiều lần lỗi, mỗi lần có vòng đời) hay chỉ là thuộc tính hoặc dòng nhật ký của Ticket?
2. **Chuyến kỹ thuật và Việc**: một đối tượng hay hai? Chuyến có phải là một loại Việc, hay Chuyến *chứa* nhiều Việc?
3. **Kế hoạch bảo trì và Lượt bảo trì**: tách hai hay gộp (kế hoạch = các lượt tương lai)?
4. **Bảo hành**: thuộc tính của Máy hay đối tượng riêng (có gia hạn, có điều khoản)?
5. **Lõi lọc**: là đối tượng (có serial hoặc tồn kho) hay chỉ là mặt hàng trên Phiếu kho?
6. **Mặt hàng / Sản phẩm**: chưa có trong danh sách giao nhưng Máy, Phiếu kho, Đơn bán đều cần. Có đưa vào guide không?
7. **Kỹ thuật viên / Nhân viên**: là đối tượng (có trang chi tiết) hay chỉ là thuộc tính "người"?
8. **Lượt bảo trì và Ticket**: lượt bảo trì có thể sinh ra ticket không, và ngược lại?
9. **Đơn bán và Máy**: máy được tạo từ đơn bán, hay tạo riêng lúc lắp?
10. Các ô "?" trong 6b.

### 6f. CEO đã chốt (02/12/2026) — thay cho phần nháp ở trên khi lệch

| # | Câu | CEO chốt |
|---|---|---|
| 1 | Ticket / Lần lỗi | **Ticket = 1 máy + 1 mã lỗi.** Máy có thêm mã lỗi khác → ticket khác; 2 máy cùng lỗi → 2 ticket (khác máy, khác serial). **Lần lỗi** = nhật ký theo dõi (track log) của CÙNG lỗi đó, mỗi lần đánh số và mang **ngày khách báo thật**: "Lần n · ngày · khách báo gì → xử lý gì", vd: *Lần 1 · 22/2: KH báo lỗi E3 → xử lý ABC* · *Lần 2 · 24/2: KH báo dùng 1 ngày lại lỗi → xử lý ABC…*. Là dòng trong ticket (không trang riêng), hiện cả trên thẻ máy. |
| 2 | Chuyến kỹ thuật / Việc | **Một đối tượng Việc.** Chuyến kỹ thuật (lắp đặt, bảo hành, sửa, bảo trì…) là Việc loại kỹ thuật, hiện trên lịch. Một chuyến = **1 Việc + danh sách đầu việc con** (vd thay lõi, sửa rò gắn TK-01, thu tiền). Việc gắn được: **ticket, lượt bảo trì, đơn bán, khách trực tiếp** (ticket đã nối khách). |
| 3 | Gói / lượt bảo trì | **Gói có trang, lượt là dòng** trong gói. Hệ lọc tổng: bảo trì định kỳ đi theo hệ lọc tổng, có danh sách lịch bảo trì, **tự lên lịch**; có thể thêm view lịch làm việc kỹ thuật. Báo lỗi lọc tổng → **ticket + Việc kỹ thuật**, không trừ lượt định kỳ. Máy lọc uống (âm tủ, để bàn) báo lỗi → ticket. Đi bảo trì thấy lỗi → nút tạo ticket từ lượt, hai bên nối nhau. |
| 4 | Bảo hành | **Thông tin trên thẻ máy**, không trang riêng. |
| 5 | Lõi lọc | **Dòng "lần thay lõi" theo máy** (lõi phải đi theo máy); trong kho lõi là **mặt hàng riêng**. |
| 6 | Sản phẩm | **Một trang sản phẩm**, không mục menu riêng; bấm tên sản phẩm ở mọi chỗ (dòng kho, đơn, thẻ máy, vật tư ticket) đều mở trang này. |
| 7 | Nhân viên | **Có trang riêng.** Tab Việc có view tổng quan việc các phòng ban, chia theo tab. |
| 8 | Máy xuất hiện khi nào | **Lúc lắp**: hiện mã máy (model) trước, **serial bổ sung sau**; lắp xong hướng dẫn khách kích hoạt bảo hành. |
| 9 | Trang máy hiện | Ticket của máy · lần thay lõi + hạn kế · Việc kỹ thuật đã làm · vật tư đã dùng từ kho. |
| — | **Ai bấm kích hoạt bảo hành** | **ĐANG CHỜ** — CEO đang hỏi lại, chưa chốt. |
| 10 | Khách CSKH / khách Sales | **Gom về một chỗ quản lý** (một danh sách, một trang KH; tab Máy · Việc · Đơn hàng · Nhật ký thêm vào bố cục hiện tại). **Gộp về MỘT bảng khách tổng** (lộ trình MD #5 giữ). Nguồn ghi vẫn 2: Google Sheet là gốc khách Sales → đồng bộ vào bảng tổng; app ghi thẳng bảng tổng. Khách chưa mua = "đang sales"; đã mua thì có sản phẩm trong trang KH. Danh sách chung (ticket, lịch KT, Việc, đơn) bấm dòng → mở trang KH đúng tab. Còn chốt: trường chung lệch thì bên nào thắng. |

Lệch với thứ đã có (cần sửa khi lên plan): lộ trình MD 27/11 quyết định #6 ghi "lỗi mới báo thì thêm lần trong cùng ticket" → nay lỗi khác mã = ticket khác; code hiện cho 1 ticket nhiều máy (`ticket_may`); chuyến kỹ thuật (`lich_ky_thuat*`) và Việc (`work.task`) đang là hai hệ bảng riêng.

---

## Nguồn

1. Prater, S. V. "Object-Oriented UX", A List Apart, 2015-10-20. https://alistapart.com/article/object-oriented-ux/
2. Prater, S. V. "OOUX: A Foundation for Interaction Design", A List Apart, 2016-04-19. https://alistapart.com/article/ooux-a-foundation-for-interaction-design/
3. ooux.com, "What is OOUX". https://www.ooux.com/what-is-ooux
4. ooux.com, Training (mô tả X-Ray UX with ORCA / Discovery round). https://www.ooux.com/training
5. The UX Level-Up Podcast (OOUX, Sophia Prater), danh sách tập ORCA Series #3–#15, 080, 074, 088. https://creators.spotify.com/pod/profile/ooux
6. ooux.com, "Designing with ORCA" (Prioritization & Representation). https://www.ooux.com/offerings/fourfails
7. Prater, S. V., bình luận trên Medium về Nested Object Matrix (chỉ đọc được qua đoạn trích tìm kiếm; trang trả 403). https://sophiavux.medium.com/this-is-so-much-of-what-i-teach-in-ooux-4e5f84672149
8. Evans, E. "Domain-Driven Design Reference" (2015). https://www.domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf
