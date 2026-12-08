# Dữ liệu demo CSKH (CHỈ LOCAL)

7 khách giả (`KH-DEMO-01..07`, SĐT `0999000xxx`), 7 máy (`S-DEMO-*`, `TAM-DEMO-103`), 9 ticket (`TK-DEMO-101..602`)
để thử mọi màn CSKH. App đọc cả hai DB khi `CSKH_NGUON=md` → nạp **cả hai** file, ST trước.

```bash
# nạp (chạy lại được, chỉ thêm dòng)
wsl.exe -e docker exec -i supabase_db_gwt-platform    psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/seed-demo-cskh-st.sql
wsl.exe -e docker exec -i supabase_db_GWT-Masterdata psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/seed-demo-cskh-md.sql

# gỡ (cùng một file, chạy cho từng DB)
wsl.exe -e docker exec -i supabase_db_gwt-platform    psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/xoa-demo-cskh.sql
wsl.exe -e docker exec -i supabase_db_GWT-Masterdata psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/xoa-demo-cskh.sql
```

- Không chạy lên Supabase cloud / production.
- Ngày (hạn BH, lịch bảo trì, lịch KT) tính theo ngày chạy lần đầu. Muốn mốc mới: gỡ rồi nạp lại.
- File gỡ xoá luôn dòng do app tạo thêm trên khách / ticket / máy demo (ticket mới, ghi chú, lần lỗi…).
