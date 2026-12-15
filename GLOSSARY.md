# GWT App

Webapp nội bộ GWT: chăm sóc khách, bán hàng, việc nội bộ quanh máy lọc nước đã bán và lắp cho khách.

## Máy và sản phẩm

**Hệ (bundle)**:
Một sản phẩm bán ra dưới một mã (vd WH15A, WH30A) nhưng gồm nhiều thiết bị lắp thành một hệ lọc; chỉ bán theo cả hệ, không bán lẻ từng thiết bị trong hệ. Mã hệ là dòng nhóm, không có hàng thật trong kho. Danh mục: bảng `product_bundle` (Mã thành phẩm → Mã thành phần, Số lượng — dạng BOM).
_Avoid_: Combo, bộ combo

**Thiết bị trong hệ**:
Một thiết bị của Hệ (vd GTEP-50A01-G, GTEF-30A01-G, GTEC-30A01-G trong WH30A), có serial, tồn kho, bảo hành và lịch thay lõi riêng.
_Avoid_: Thành phần combo, máy con
