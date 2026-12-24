-- Kiểm cs_sales_sang_cskh / cs_quet_sales_sang_cskh trên DB LOCAL. Dùng khách có sẵn, bọc BEGIN/ROLLBACK → không để lại dấu vết.
-- Chạy: docker exec -i supabase_db_gwt-platform psql -U postgres -v ON_ERROR_STOP=1 < db/cs/tests/sales_sang_cskh.test.sql
begin;
do $$
declare v_truoc int; v_n int; v_ma text; v_id uuid; r record; r2 record;
begin
  -- Dọn hồ sơ do lượt quét trước tạo (chưa gắn máy) để chạy được cả khi DB local đã quét rồi — ROLLBACK trả lại hết.
  delete from cs_customers k where k.source = 'Sales (tự động khi giao máy)' and not exists (select 1 from installed_base i where i.customer_id = k.id);
  select count(*) into v_truoc from cs_customers;

  -- Quét hết: có tạo/nối; chạy lại không sinh thêm; không hồ sơ nào trùng 9 số cuối do lượt quét tạo ra.
  v_n := cs_quet_sales_sang_cskh();
  if v_n = 0 then raise exception 'quét hết mà không chuyển khách nào'; end if;
  if cs_quet_sales_sang_cskh() <> 0 then raise exception 'chạy lần hai vẫn tạo thêm'; end if;
  if exists (select 1 from cs_customers a join cs_customers b on b.id <> a.id and b.trang_thai <> 'da_xoa'
              and right(regexp_replace(b.primary_phone,'\D','','g'),9) = right(regexp_replace(a.primary_phone,'\D','','g'),9)
             where a.source = 'Sales (tự động khi giao máy)' and a.primary_phone is not null) then raise exception 'tạo hồ sơ trùng SĐT'; end if;
  if exists (select 1 from cs_customers where source = 'Sales (tự động khi giao máy)' and (primary_phone is null or ma_kh is null)) then
    raise exception 'tự động chuyển khách không SĐT / thiếu mã KH'; end if;
  raise notice 'quét hết: % khách, trong đó tạo mới %', v_n, (select count(*) from cs_customers) - v_truoc;

  -- Bấm nút với khách KHÔNG SĐT: tạo hồ sơ cần xin số; bấm lại trả đúng hồ sơ đó; hàng chờ nhận ra khách.
  select ma_sales into v_ma from v_bh_cho_kich_hoat where customer_id is null and sdt_khach is null and ma_sales is not null limit 1;
  select * into r from cs_sales_sang_cskh(v_ma, 'test');
  if r.ket_qua <> 'tao' or not (select needs_phone from cs_customers where id = r.cs_id) then raise exception 'nút: %', r; end if;
  select * into r2 from cs_sales_sang_cskh(v_ma, 'test');
  if r2.ket_qua <> 'da_co' or r2.cs_id <> r.cs_id then raise exception 'bấm lại: %', r2; end if;
  if exists (select 1 from v_bh_cho_kich_hoat where ma_sales = v_ma and customer_id is distinct from r.cs_id) then raise exception 'hàng chờ chưa nhận khách không SĐT'; end if;

  -- Hồ sơ đã bị xoá: không dựng lại.
  select id, customer_code into v_id, v_ma from cs_customers where source = 'Sales (tự động khi giao máy)' limit 1;
  update cs_customers set trang_thai = 'da_xoa' where id = v_id;
  select * into r from cs_sales_sang_cskh(v_ma, null);
  if r.ket_qua <> 'can_xem' then raise exception 'dựng lại hồ sơ đã xoá: %', r; end if;
  raise notice 'ĐẠT';
end $$;
rollback;
