-- Bot GHI ĐƠN NHẬP TRÊN APP vào Google Sheet Sales (việc 4, duyệt 04/11/2026: Sheet là nguồn chuẩn, app là thêm cửa nhập / sửa).
-- Hàm CHỈ ĐỌC trên DB app GWT (GWT-SalesTracking). Nguồn: gwt-discord-bot db/sales/bot-don-app.sql (test: shopee/sales-don-app.test.mjs).
-- Trả MỌI đơn nhập trên app (sales_orders) kèm sản phẩm (sales_order_items) + tên kênh (dim_channel) — đủ cột để bot ghi đúng dòng Sheet.
-- Đơn xoá trên app biến khỏi kết quả → bot (nhớ mã đã ghi) đánh dấu "Huỷ" trên Sheet, KHÔNG xoá dòng.
-- Quyền: kho_bot_serial + service_role. anon/authenticated: không.

create or replace function public.bot_ds_don_app() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'order_code', o.order_code, 'source_tab', o.source_tab, 'order_date', o.order_date, 'partner_order_code', o.partner_order_code,
      'kenh', c.channel_l1, 'kenh_chi_tiet', coalesce(nullif(o.channel_detail, ''), c.channel_l2), 'customer_name', o.customer_name,
      'phone', o.phone, 'address', o.address, 'province', o.province, 'status', o.status, 'payment_status', o.payment_status,
      'note', o.note, 'shipping_code', o.shipping_code, 'tracking_url', o.tracking_url, 'install_date', o.install_date,
      'kich_hoat_bh', o.kich_hoat_bh, 'gui_hdsd', o.gui_hdsd, 'qua_tang', o.qua_tang, 'su_dung_qua_tang', o.su_dung_qua_tang,
      'payment_method', o.payment_method, 'tien_coc', o.tien_coc, 'xuat_hoa_don', o.xuat_hoa_don, 'da_doi_soat', o.da_doi_soat, 'created_by', o.created_by, 'created_at', o.created_at, 'updated_at', o.updated_at,
      'items', coalesce((select jsonb_agg(jsonb_build_object('line_no', i.line_no, 'internal_code', i.internal_code, 'product_name', i.product_name,
                  'quantity', i.quantity, 'unit_price_vat', i.unit_price_vat, 'vat_pct', i.vat_pct, 'vat_loai', i.vat_loai, 'is_gift', i.is_gift, 'note', i.note)
                  order by i.line_no) from sales_order_items i where i.order_id = o.order_id), '[]'))
    order by o.created_at), '[]')
  from sales_orders o left join dim_channel c on c.id = o.channel_id
  where o.order_code is not null
$$;

do $$
declare r text;
begin
  execute 'revoke all on function public.bot_ds_don_app() from public';
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function public.bot_ds_don_app() from %I', r); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute 'grant execute on function public.bot_ds_don_app() to kho_bot_serial'; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then execute 'grant execute on function public.bot_ds_don_app() to service_role'; end if;
end $$;
