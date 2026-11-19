-- Bot đọc tin ticket ở Discord (#chăm-sóc-khách-hàng) — GIAI ĐOẠN THỬ: hàm CHỈ ĐỌC trên DB app GWT (GWT-SalesTracking).
-- Nguồn: gwt-discord-bot db/ticket/bot-tra-ticket.sql (test PGlite: shopee/ticket-tra.test.mjs). Giao 04/11/2026.
-- Tra theo SĐT + serial + mã máy trong tin → khách (cs_customers / customer_contacts), máy đã lắp (installed_base — ticket.serial
-- tham chiếu bảng này), máy của khách, các loại ticket đang dùng. Bot dựng BẢN XEM TRƯỚC ticket, chưa ghi gì.
-- Quyền: kho_bot_serial (tài khoản DB app của bot) + service_role. anon/authenticated: không.

create or replace function public.bot__so(p text) returns text language sql immutable as $$
  -- SĐT về 9 số cuối (bỏ 0 / 84 / dấu cách / chấm): 0900 000 107 = +84900000107 = 900000107
  select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 9)
$$;

create or replace function public.bot_tra_ticket(p_sdt text, p_serials text[] default '{}', p_ma text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with so as (select public.bot__so(p_sdt) s),
  khach as (
    select distinct c.id, c.full_name, c.customer_code, c.primary_phone, c.province
      from cs_customers c, so
     where length(so.s) = 9 and (public.bot__so(c.primary_phone) = so.s
        or exists (select 1 from customer_contacts k where k.customer_id = c.id and public.bot__so(k.phone) = so.s))
  ),
  may as (
    select b.serial, b.internal_code, b.customer_id, b.install_date, b.status, c.full_name ten_khach
      from installed_base b left join cs_customers c on c.id = b.customer_id
     where upper(b.serial) = any (select upper(x) from unnest(coalesce(p_serials, '{}')) x)
  ),
  may_khach as (
    select b.serial, b.internal_code, b.install_date, b.status, b.customer_id
      from installed_base b where b.customer_id in (select id from khach)
  )
  select jsonb_build_object(
    'khach', coalesce((select jsonb_agg(to_jsonb(k)) from khach k), '[]'),
    'may', coalesce((select jsonb_agg(to_jsonb(m)) from may m), '[]'),
    -- mọi máy của khách (bot tự lọc theo mã trong tin; khách 1 máy đúng mã mà tin quên serial → gợi ý máy đó)
    'may_cua_khach', coalesce((select jsonb_agg(to_jsonb(m) order by m.install_date desc nulls last) from may_khach m), '[]'),
    'loai', coalesce((select jsonb_agg(t order by t) from (select distinct ticket_type t from tickets where ticket_type is not null) x), '[]'))
$$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.bot_tra_ticket(text, text[], text)', 'public.bot__so(text)'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute format('grant execute on function %s to kho_bot_serial', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
