-- Bot báo ticket mới lên Discord (admin/ticket/tk-bao-moi.mjs) — chị Trang yêu cầu 25/11/2026:
-- mỗi ticket lên hệ thống (tạo trên app hay từ tin Discord) → báo #chăm-sóc-khách-hàng, tag chị Trang + anh Như.
--
-- Một câu hỏi mỗi phút, nhẹ: p_dau = dấu vân tay bot đang giữ (md5 danh sách mã ticket).
--   Không đổi → trả {"dau"} (~40 byte).  Đổi → trả thêm "ds" = ticket có created_at trong p_ngay ngày gần nhất (~4 KB).
-- Bot so mã với danh sách mã đã biết (không dựa vào created_at, vì app cho chọn ngày tạo lùi — vd TK-2611-010 created_at 00:00).
-- Chỉ đọc. Chạy trong SQL Editor của GWT-SalesTracking (một lần; chạy lại vô hại).
create or replace function public.bot_ticket_moi(p_dau text default null, p_ngay int default 30)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare d text;
begin
  select md5(coalesce(string_agg(ticket_code::text, ',' order by ticket_code), '')) into d from tickets;
  if d is not distinct from p_dau then return jsonb_build_object('dau', d); end if;
  return jsonb_build_object('dau', d, 'ds', coalesce((
    select jsonb_agg(to_jsonb(y) order by y.created_at, y.ticket_code) from (
      select v.ticket_code::text, t.created_at, v.ticket_type::text as loai, v.state::text as state,
             v.product_name::text as may, coalesce(t.serial, t.source_serial)::text as serial, v.province::text as tinh,
             v.customer_name::text as khach, v.cs_ten::text as cs, v.ky_thuat_ten::text as kt, t.cs_theo_doi::text as theo_doi,
             coalesce(t.khan, false) as khan, left(v.description, 300)::text as mo_ta, t.discord_msg_id::text as discord_msg_id
      from tickets t join v_tickets v on v.ticket_code = t.ticket_code
      where t.created_at > now() - make_interval(days => greatest(p_ngay, 1))
    ) y), '[]'::jsonb));
end $$;

revoke all on function public.bot_ticket_moi(text, int) from public, anon, authenticated;
grant execute on function public.bot_ticket_moi(text, int) to kho_bot_serial, service_role;
