-- Bot báo ĐƠN MỚI vào Discord #chăm-sóc-khách-hàng (giao 04/11/2026). Hàm CHỈ ĐỌC trên DB app GWT (GWT-SalesTracking).
-- Nguồn: gwt-discord-bot db/sales/bot-bao-don.sql (test PGlite: shopee/sales-bao-don.test.mjs).
-- Gộp 2 nguồn đơn: (1) đơn từ Google Sheet Sales (sales_order_lines — chị Hiền nhập Sheet rồi bấm Đồng bộ),
-- (2) đơn nhập trên app (sales_orders + sales_order_items). Mỗi mã đơn một dòng; thông tin đơn lấy ở DÒNG ĐẦU (id nhỏ nhất)
-- vì Sheet chỉ điền khách/kênh ở dòng đầu. KHÔNG trả SĐT / địa chỉ (tin đăng lên kênh chung).
-- Sửa 05/11/2026: đơn app có tên kênh (dim_channel) + sản phẩm ghi TÊN (dễ đọc cho CEO), không chỉ mã.
-- Quyền: role kho_bot_serial (tài khoản DB của bot trên Mac mini) + service_role. anon/authenticated: không.

create or replace function public.bot_ds_don(p_tu_ngay date)
returns table (order_code text, nguon text, source_tab text, order_date date, channel text, channel_detail text, customer_name text,
               province text, so_dong int, tong_vat numeric, san_pham text, nguoi_tao text, tao_luc timestamptz,
               tinh_trang_hang text, thanh_toan text)
language sql stable security definer set search_path = public as $$
  with dau as (
    select distinct on (l.order_code) l.* from sales_order_lines l
     where l.order_code is not null and l.order_date >= p_tu_ngay
     order by l.order_code, l.id
  ), gom as (
    select l.order_code, count(*)::int so_dong, sum(coalesce(l.amount_vat, 0)) tong_vat, max(l.synced_at) synced_at,
           string_agg(coalesce(nullif(l.product_name, ''), nullif(l.internal_code, ''), l.product_code, '?') || ' ×' || trim(to_char(coalesce(l.quantity, 0), 'FM999999990.##')), ', ' order by l.id) san_pham
      from sales_order_lines l join dau d on d.order_code = l.order_code
     group by l.order_code
  )
  select d.order_code, 'sheet', d.source_tab, d.order_date, d.channel, d.channel_detail, d.customer_name, d.province,
         g.so_dong, g.tong_vat, g.san_pham, null::text, g.synced_at, d.fulfillment_status, d.payment_status
    from dau d join gom g on g.order_code = d.order_code
  union all
  select o.order_code, 'app', o.source_tab, o.order_date, c.channel_l1, coalesce(nullif(o.channel_detail, ''), c.channel_l2), o.customer_name, o.province,
         count(i.id)::int, coalesce(o.total_vat, sum(coalesce(i.amount_vat, 0))),
         string_agg(coalesce(nullif(i.product_name, ''), i.internal_code, '?') || ' ×' || trim(to_char(coalesce(i.quantity, 0), 'FM999999990.##')), ', ' order by i.line_no),
         o.created_by, o.created_at, o.status, o.payment_status
    from sales_orders o left join sales_order_items i on i.order_id = o.order_id left join dim_channel c on c.id = o.channel_id
   where o.order_code is not null and (o.order_date >= p_tu_ngay or o.created_at >= p_tu_ngay)
   group by o.order_id, c.id
$$;

do $$
declare r text;
begin
  execute 'revoke all on function public.bot_ds_don(date) from public';
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function public.bot_ds_don(date) from %I', r); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute 'grant execute on function public.bot_ds_don(date) to kho_bot_serial'; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then execute 'grant execute on function public.bot_ds_don(date) to service_role'; end if;
end $$;
