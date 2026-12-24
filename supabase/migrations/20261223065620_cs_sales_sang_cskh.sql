-- Khách Sales mua máy → TỰ có hồ sơ CSKH khi giao máy (CEO 23/12/2026 "Tự động khi giao máy").
-- Cách lùi nếu hỏng: select cron.unschedule('cs-sales-sang-cskh'); drop function public.cs_quet_sales_sang_cskh();
--   drop function public.cs_sales_sang_cskh(text, text); drop view public.v_khach_da_nhan_may; dựng lại view v_bh_cho_kich_hoat theo bản trong baseline.
--
-- Trước đây CSKH phải gõ tay lại từng khách; app chỉ nối được khi trùng SĐT.
--  1. cs_sales_sang_cskh(mã Sales, người)  — MỘT khách: nối hồ sơ CSKH trùng SĐT, chưa có thì tạo. Nút "Tạo hồ sơ CSKH" gọi hàm này.
--  2. cs_quet_sales_sang_cskh()            — quét đơn có MÁY đã giao, khách có SĐT đúng dạng → gọi hàm 1. Cron 15 phút một lần
--     + app gọi ngay sau khi lưu đơn. Quét theo lượt chứ không dùng trigger: Google Sheet đồng bộ là ghi lại cả bảng đơn.
--  3. v_bh_cho_kich_hoat                   — nối khách theo MÃ SALES trước rồi mới tới SĐT (khách không SĐT trước đây không bao giờ
--     khớp), bỏ hồ sơ CSKH đã xoá, thêm đơn tạo trên app, thêm cột ma_sales.
--
-- Chỉ tự làm khi CHẮC CHẮN; mọi ca lấp lửng trả 'can_xem' kèm lý do để người quyết. Không sửa/không ghi bảng `customers`.
-- Không có mốc ngày: lượt quét đầu tiên chuyển luôn khách cũ có SĐT (CEO 23/12 "Chuyển hết"; đo prod: 107 khách, 84 tạo · 23 nối).

-- Khách ĐÃ NHẬN MÁY = có đơn chứa máy ở tình trạng đã giao. MỘT chỗ định nghĩa: lượt quét + nhãn "Chờ kích hoạt" cùng đọc.
create or replace view public.v_khach_da_nhan_may with (security_invoker = true) as
select cp.customer_code
  from public.sales_order_lines l
  join public.customer_purchases cp on cp.order_code = l.order_code
 where l.category_l1 = 'Machines' and cp.customer_code is not null
   and lower(btrim(l.fulfillment_status)) in ('đã giao chờ lắp', 'chờ lắp', 'đã lắp đặt', 'hoàn thành', 'hoàn thành (không lắp)')
union
select o.customer_code
  from public.sales_orders o
  join public.sales_order_items i on i.order_id = o.order_id and i.category_l1 = 'Machines'
 where o.customer_code is not null
   and lower(btrim(o.status)) in ('đã giao chờ lắp', 'chờ lắp', 'đã lắp đặt', 'hoàn thành', 'hoàn thành (không lắp)');
revoke all on public.v_khach_da_nhan_may from public, anon, authenticated;
grant select on public.v_khach_da_nhan_may to service_role;

create or replace function public.cs_sales_sang_cskh(p_ma text, p_nguoi text default null)
returns table (ket_qua text, cs_id uuid, ly_do text)
language plpgsql security definer set search_path = '' as $$
declare
  s      public.customers%rowtype;
  v_sdt  text;
  v_p9   text;
  v_ids  uuid[];
  v_ma   text;
  v_id   uuid;
begin
  -- Hai lượt chạy chồng nhau (cron + người bấm nút) không được tạo hai hồ sơ.
  perform pg_advisory_xact_lock(hashtext('cs_sales_sang_cskh'));

  select * into s from public.customers c where c.customer_code = p_ma;
  if not found then
    return query select 'can_xem', null::uuid, 'Không tìm thấy khách bên Sales.'; return;
  end if;

  select k.id into v_id from public.cs_customers k where k.customer_code = p_ma and k.trang_thai <> 'da_xoa';
  if found then
    return query select 'da_co', v_id, null::text; return;
  end if;

  v_sdt := case when s.phone_chuan ~ '^0\d{9,10}$' then s.phone_chuan end;
  if v_sdt is not null then
    v_p9 := right(v_sdt, 9);

    select array_agg(k.id) into v_ids from public.cs_customers k
     where k.trang_thai <> 'da_xoa' and right(regexp_replace(coalesce(k.primary_phone, ''), '\D', '', 'g'), 9) = v_p9;
    if cardinality(v_ids) > 1 then
      return query select 'can_xem', null::uuid, 'Có nhiều hồ sơ CSKH cùng số điện thoại này. Gộp lại trước.'; return;
    elsif cardinality(v_ids) = 1 then
      select k.customer_code into v_ma from public.cs_customers k where k.id = v_ids[1];
      if v_ma is not null then
        return query select 'can_xem', v_ids[1], 'Hồ sơ CSKH cùng số điện thoại đang nối mã Sales ' || v_ma || '.'; return;
      end if;
      update public.cs_customers k set customer_code = p_ma where k.id = v_ids[1];
      insert into public.audit_log (actor, hanh_dong, doi_tuong, chi_tiet, ket_qua)
      values (coalesce(p_nguoi, 'he_thong'), 'sales_sang_cskh', 'khach:' || v_ids[1], jsonb_build_object('ma_sales', p_ma, 'cach', 'noi'), 'ok');
      return query select 'noi', v_ids[1], null::text; return;
    end if;

    -- Số này đang là SĐT PHỤ của khách khác (người nhà, thư ký): cùng khách hay không thì người quyết.
    select ct.customer_id into v_id from public.customer_contacts ct
      join public.cs_customers k on k.id = ct.customer_id and k.trang_thai <> 'da_xoa'
     where right(regexp_replace(coalesce(ct.phone, ''), '\D', '', 'g'), 9) = v_p9 limit 1;
    if found then
      return query select 'can_xem', v_id, 'Số điện thoại này đang là số phụ của một khách CSKH.'; return;
    end if;

    -- Hồ sơ cùng số đã bị người xoá: không tự dựng lại (primary_phone cũng là khoá duy nhất, kể cả hồ sơ đã xoá).
    if exists (select 1 from public.cs_customers k
                where right(regexp_replace(coalesce(k.primary_phone, ''), '\D', '', 'g'), 9) = v_p9) then
      return query select 'can_xem', null::uuid, 'Hồ sơ CSKH cùng số điện thoại đã bị xoá trước đó.'; return;
    end if;
  end if;

  insert into public.cs_customers (
    full_name, primary_phone, needs_phone, address, province, customer_code, source, trang_thai, ma_kh,
    channel_id, sales_owner, email, ngay_sinh, ten_cty, mst, dia_chi_cty, sdt_cty, email_cty, nguoi_dai_dien, chuc_vu_dai_dien
  ) values (
    coalesce(nullif(btrim(s.name), ''), 'Khách ' || p_ma), v_sdt, v_sdt is null, s.address, s.province, p_ma,
    case when p_nguoi is null then 'Sales (tự động khi giao máy)' else 'Sales (tạo từ khách Sales)' end, 'da_duyet',
    -- Giữ chung một mã KH hai khu; mã đã có hồ sơ khác dùng thì để trigger cấp mã mới.
    case when not exists (select 1 from public.cs_customers k where k.ma_kh = s.ma_kh) then s.ma_kh end,
    s.channel_id, s.sales_owner, s.email, s.ngay_sinh, s.company_invoice, s.tax_code, s.dia_chi_cty, s.sdt_cty, s.email_cty,
    s.nguoi_dai_dien, s.chuc_vu_dai_dien
  ) returning id into v_id;
  insert into public.audit_log (actor, hanh_dong, doi_tuong, chi_tiet, ket_qua)
  values (coalesce(p_nguoi, 'he_thong'), 'sales_sang_cskh', 'khach:' || v_id, jsonb_build_object('ma_sales', p_ma, 'cach', 'tao'), 'ok');
  return query select 'tao', v_id, null::text;
end $$;

comment on function public.cs_sales_sang_cskh(text, text) is
  'Đưa MỘT khách Sales sang CSKH: nối hồ sơ trùng SĐT, chưa có thì tạo. Trả tao | noi | da_co | can_xem (kèm lý do). CEO 23/12/2026.';

create or replace function public.cs_quet_sales_sang_cskh()
returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0; v_kq text;
begin
  for r in
    select c.customer_code
      from public.customers c
     where c.phone_chuan ~ '^0\d{9,10}$'
       and exists (select 1 from public.v_khach_da_nhan_may d where d.customer_code = c.customer_code)
       and not exists (select 1 from public.cs_customers k where k.customer_code = c.customer_code and k.trang_thai <> 'da_xoa')
     order by c.total_orders desc nulls last, c.customer_code
  loop
    select t.ket_qua into v_kq from public.cs_sales_sang_cskh(r.customer_code) t;
    if v_kq in ('tao', 'noi') then n := n + 1; end if;
  end loop;
  return n;
end $$;

comment on function public.cs_quet_sales_sang_cskh() is
  'Quét đơn có máy ĐÃ GIAO, khách có SĐT → cs_sales_sang_cskh. Trả số khách vừa tạo/nối. Cron cs-sales-sang-cskh.';

revoke all on function public.cs_sales_sang_cskh(text, text) from public, anon, authenticated;
revoke all on function public.cs_quet_sales_sang_cskh() from public, anon, authenticated;
grant execute on function public.cs_sales_sang_cskh(text, text) to service_role;
grant execute on function public.cs_quet_sales_sang_cskh() to service_role;

create or replace view public.v_bh_cho_kich_hoat with (security_invoker = true) as
select 'da_lap_chua_kich_hoat'::text as nguon,
       ib.serial,
       ib.internal_code as ma_noi_bo,
       sr.ten_noi_bo,
       k.id as customer_id,
       k.full_name as ten_khach,
       k.primary_phone as sdt_khach,
       k.address as dia_chi,
       ib.install_date as ngay_lap,
       null::date as ngay_dat_hang,
       null::text as ma_don,
       1 as so_luong,
       ib.created_at as tao_luc,
       null::text as ma_sales
  from public.installed_base ib
  left join public.warranty w on w.serial = ib.serial
  left join public.serial_registry sr on sr.serial = ib.serial
  left join public.cs_customers k on k.id = ib.customer_id
 where w.activated is not true
union all
select 'don_sales_chua_gan_may'::text,
       null::text,
       d.internal_code,
       max(d.product_name),
       k.id,
       coalesce(k.full_name, c.name),
       coalesce(k.primary_phone, c.phone_chuan),
       coalesce(k.address, c.address),
       null::date,
       max(d.order_date),
       max(d.order_code),
       (sum(d.quantity)::integer - (select count(*) from public.installed_base ib where ib.customer_id = k.id and ib.internal_code = d.internal_code))::integer,
       max(d.luc),
       c.customer_code
  from (
    select cp.customer_code, cp.order_code, cp.order_date, cp.internal_code, cp.product_name, cp.quantity::numeric as quantity, cp.synced_at as luc
      from public.customer_purchases cp where cp.category_l1 = 'Machines'
    union all
    select o.customer_code, o.order_code, o.order_date, i.internal_code, i.product_name, i.quantity, o.updated_at
      from public.sales_orders o join public.sales_order_items i on i.order_id = o.order_id
     where i.category_l1 = 'Machines' and coalesce(o.status, '') not in ('Huỷ', 'Hoàn hàng')
  ) d
  join public.customers c on c.customer_code = d.customer_code
  left join lateral (
    select x.id, x.full_name, x.primary_phone, x.address from public.cs_customers x
     where x.trang_thai <> 'da_xoa' and (x.customer_code = c.customer_code or x.primary_phone = c.phone_chuan)
     order by (x.customer_code = c.customer_code) desc nulls last limit 1
  ) k on true
 group by d.internal_code, c.id, c.customer_code, c.name, c.phone_chuan, c.address, k.id, k.full_name, k.primary_phone, k.address
having sum(d.quantity)::integer > (select count(*) from public.installed_base ib where ib.customer_id = k.id and ib.internal_code = d.internal_code);

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('cs-sales-sang-cskh', '*/15 * * * *', 'select public.cs_quet_sales_sang_cskh()');
  else
    raise notice 'Không có pg_cron (DB local?) — bỏ qua lịch chạy. Gọi tay: select public.cs_quet_sales_sang_cskh();';
  end if;
end $$;

notify pgrst, 'reload schema';
